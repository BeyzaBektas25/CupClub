
import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { DataSource, EntityManager } from 'typeorm';
import { getRewardPointsCost } from './reward-catalog';

@Injectable()
export class CartService {
  constructor(private readonly dataSource: DataSource) {}

  private async getOrCreateCart(
    manager: EntityManager,
    userId: number,
    branchId?: number,
  ) {
    await manager.query(
      `
      INSERT INTO "Carts" (user_id, branch_id, created_at, updated_at)
      VALUES ($1, $2, NOW(), NOW())
      ON CONFLICT (user_id) WHERE user_id IS NOT NULL
      DO UPDATE SET updated_at = NOW()
      `,
      [userId, branchId ?? null],
    );

    const carts = await manager.query(
      `
      SELECT *
      FROM "Carts"
      WHERE user_id = $1
      FOR UPDATE
      `,
      [userId],
    );

    if (!carts.length) {
      throw new BadRequestException('Sepet oluşturulamadı.');
    }

    const cart = carts[0];

    if (branchId !== undefined && branchId !== null) {
      if (
        cart.branch_id !== null &&
        Number(cart.branch_id) !== Number(branchId)
      ) {
        const items = await manager.query(
          `SELECT id FROM "CartItems" WHERE cart_id = $1 LIMIT 1`,
          [cart.id],
        );

        if (items.length > 0) {
          throw new BadRequestException(
            'Sepetinizde başka bir şubeye ait ürünler var. Şube değiştirmek için önce sepetinizi boşaltın.',
          );
        }
      }

      await manager.query(
        `
        UPDATE "Carts"
        SET branch_id = $2, updated_at = NOW()
        WHERE id = $1
        `,
        [cart.id, branchId],
      );

      cart.branch_id = branchId;
    }

    return cart;
  }

  private async getLockedLoyaltyAccount(
    manager: EntityManager,
    userId: number,
  ) {
    await manager.query(
      `
      INSERT INTO "LoyaltyAccounts"
        (user_id, total_points, current_stamps, updated_at)
      VALUES ($1, 0, 0, NOW())
      ON CONFLICT (user_id) DO NOTHING
      `,
      [userId],
    );

    const accounts = await manager.query(
      `
      SELECT *
      FROM "LoyaltyAccounts"
      WHERE user_id = $1
      FOR UPDATE
      `,
      [userId],
    );

    if (!accounts.length) {
      throw new BadRequestException('Sadakat hesabı bulunamadı.');
    }

    return accounts[0];
  }

  private async addPointsTransaction(
    manager: EntityManager,
    accountId: number,
    type: string,
    pointsChanged: number,
  ) {
    await manager.query(
      `
      INSERT INTO "LoyaltyTransactions"
        (
          loyalty_account_id,
          order_id,
          transaction_type,
          points_changed,
          stamps_changed,
          created_at
        )
      VALUES ($1, NULL, $2, $3, 0, NOW())
      `,
      [accountId, type, pointsChanged],
    );
  }

  private async validateProductAndOptions(
    manager: EntityManager,
    branchId: number,
    productId: number,
    optionIds: number[],
    isReward: boolean,
  ) {
    const products = await manager.query(
      `
      SELECT
        p.id,
        p.name,
        p.is_active,
        bp.price,
        bp.is_in_stock
      FROM "Products" p
      INNER JOIN "BranchProducts" bp
        ON bp.product_id = p.id
      WHERE p.id = $1
        AND bp.branch_id = $2
      `,
      [productId, branchId],
    );

    if (!products.length || !products[0].is_active) {
      throw new NotFoundException('Ürün bu şubede bulunamadı.');
    }

    const product = products[0];

    if (!product.is_in_stock) {
      throw new BadRequestException('Bu ürün şu anda stokta yok.');
    }

    const uniqueOptionIds = [...new Set(optionIds)];

    if (uniqueOptionIds.length !== optionIds.length) {
      throw new BadRequestException('Aynı seçenek birden fazla seçilemez.');
    }

    const groups = await manager.query(
      `
      SELECT id, is_required, min_selectable, max_selectable
      FROM "ProductOptionGroups"
      WHERE product_id = $1
      `,
      [productId],
    );

    const options =
      uniqueOptionIds.length > 0
        ? await manager.query(
            `
            SELECT
              po.id,
              po.group_id,
              po.base_additional_price
            FROM "ProductOptions" po
            INNER JOIN "ProductOptionGroups" pog
              ON pog.id = po.group_id
            WHERE po.id = ANY($1::int[])
              AND pog.product_id = $2
            `,
            [uniqueOptionIds, productId],
          )
        : [];

    if (options.length !== uniqueOptionIds.length) {
      throw new BadRequestException(
        'Seçilen seçeneklerden biri bu ürüne ait değil.',
      );
    }

    // Ödül ürünlerinde zorunlu seçenek aranmaz.
    // Normal ürünlerde mevcut seçenek kuralları korunur.
    if (!isReward) {
      for (const group of groups) {
        const selectedCount = options.filter(
          (option: { group_id: number }) =>
            Number(option.group_id) === Number(group.id),
        ).length;

        const minimum = group.is_required
          ? Number(group.min_selectable)
          : 0;

        if (selectedCount < minimum) {
          throw new BadRequestException(
            `${group.id} numaralı seçenek grubu için gerekli seçim yapılmadı.`,
          );
        }

        if (selectedCount > Number(group.max_selectable)) {
          throw new BadRequestException(
            'Bir seçenek grubunda izin verilenden fazla seçim yaptınız.',
          );
        }
      }
    }

    let optionTotal = 0;

    for (const option of options) {
      const branchPrices = await manager.query(
        `
        SELECT additional_price
        FROM "BranchOptionPrices"
        WHERE branch_id = $1
          AND option_id = $2
        `,
        [branchId, option.id],
      );

      const additionalPrice =
        branchPrices.length > 0 &&
        branchPrices[0].additional_price !== null
          ? Number(branchPrices[0].additional_price)
          : Number(option.base_additional_price);

      optionTotal += additionalPrice;
    }

    return {
      product,
      optionTotal,
      optionIds: uniqueOptionIds,
    };
  }

  async getCart(userId: number) {
    return this.dataSource.transaction(async (manager) => {
      const cart = await this.getOrCreateCart(manager, userId);

      const items = await manager.query(
        `
        SELECT
          ci.id,
          ci.product_id,
          ci.quantity,
          ci.is_reward,
          ci.points_cost,
          p.name AS product_name,
          p.image_url,
          COALESCE(bp.price, 0) AS branch_price,
          bp.is_in_stock
        FROM "CartItems" ci
        INNER JOIN "Products" p ON p.id = ci.product_id
        LEFT JOIN "BranchProducts" bp
          ON bp.product_id = ci.product_id
         AND bp.branch_id = (
           SELECT branch_id FROM "Carts" WHERE id = $1
         )
        WHERE ci.cart_id = $1
        ORDER BY ci.id
        `,
        [cart.id],
      );

      const result = await Promise.all(
        items.map(async (item: any) => {
          const options = await manager.query(
            `
            SELECT
              cio.option_id,
              po.name,
              COALESCE(bop.additional_price, po.base_additional_price, 0)
                AS additional_price
            FROM "CartItemOptions" cio
            INNER JOIN "ProductOptions" po
              ON po.id = cio.option_id
            LEFT JOIN "BranchOptionPrices" bop
              ON bop.option_id = po.id
             AND bop.branch_id = (
               SELECT branch_id FROM "Carts" WHERE id = $1
             )
            WHERE cio.cart_item_id = $2
            `,
            [cart.id, item.id],
          );

          const optionTotal = options.reduce(
            (sum: number, option: any) =>
              sum + Number(option.additional_price),
            0,
          );

          const unitPrice = Number(item.branch_price) + optionTotal;
          const pointsCost = Number(item.points_cost ?? 0);

          return {
            id: Number(item.id),
            productId: Number(item.product_id),
            productName: item.product_name,
            imageUrl: item.image_url,
            quantity: Number(item.quantity),
            isReward: Boolean(item.is_reward),
            pointsCost,
            options,
            unitPrice,
            subtotal: unitPrice * Number(item.quantity),
            pointsSubtotal: pointsCost * Number(item.quantity),
            isInStock: Boolean(item.is_in_stock),
          };
        }),
      );

      const account = await manager.query(
        `
        SELECT total_points, current_stamps
        FROM "LoyaltyAccounts"
        WHERE user_id = $1
        `,
        [userId],
      );

      return {
        id: Number(cart.id),
        branchId: cart.branch_id ? Number(cart.branch_id) : null,
        items: result,
        totalAmount: result.reduce(
          (sum: number, item: any) => sum + item.subtotal,
          0,
        ),
        reservedPoints: result.reduce(
          (sum: number, item: any) => sum + item.pointsSubtotal,
          0,
        ),
        loyalty: {
          totalPoints: account.length
            ? Number(account[0].total_points)
            : 0,
          currentStamps: account.length
            ? Number(account[0].current_stamps)
            : 0,
        },
      };
    });
  }

  async addItem(
    userId: number,
    data: {
      branchId: number;
      productId: number;
      quantity?: number;
      optionIds?: number[];
      isReward?: boolean;
    },
  ) {
    const quantity = Number(data.quantity ?? 1);
    const optionIds = data.optionIds ?? [];
    const isReward = data.isReward === true;

    if (
      !Number.isInteger(quantity) ||
      quantity < 1 ||
      quantity > 50
    ) {
      throw new BadRequestException('Geçersiz ürün adedi.');
    }

    if (!Number.isInteger(data.branchId) || data.branchId < 1) {
      throw new BadRequestException('Geçerli bir şube seçilmelidir.');
    }

    if (!Number.isInteger(data.productId) || data.productId < 1) {
      throw new BadRequestException('Geçersiz ürün.');
    }

    return this.dataSource.transaction(async (manager) => {
      const cart = await this.getOrCreateCart(
        manager,
        userId,
        data.branchId,
      );

      const validated = await this.validateProductAndOptions(
        manager,
        data.branchId,
        data.productId,
        optionIds,
        isReward,
      );

      if (isReward && optionIds.length > 0) {
        throw new BadRequestException(
          'Puanla alınan ödül ürünlerine seçenek eklenemez.',
        );
      }

      let pointsCost = 0;

      if (isReward) {
        const catalogCost = getRewardPointsCost(data.productId);

        if (catalogCost === null) {
          throw new BadRequestException(
            'Bu ürün puan kataloğunda bulunmuyor.',
          );
        }

        pointsCost = catalogCost;

        const account = await this.getLockedLoyaltyAccount(
          manager,
          userId,
        );

        const requiredPoints = pointsCost * quantity;

        if (Number(account.total_points) < requiredPoints) {
          throw new BadRequestException(
            'Bu ödülü almak için yeterli puanınız yok.',
          );
        }

        await manager.query(
          `
          UPDATE "LoyaltyAccounts"
          SET total_points = total_points - $2,
              updated_at = NOW()
          WHERE id = $1
          `,
          [account.id, requiredPoints],
        );

        await this.addPointsTransaction(
          manager,
          Number(account.id),
          'CART_SPEND',
          -requiredPoints,
        );
      }

      const inserted = await manager.query(
        `
        INSERT INTO "CartItems"
          (cart_id, product_id, quantity, is_reward, points_cost)
        VALUES ($1, $2, $3, $4, $5)
        RETURNING id
        `,
        [
          cart.id,
          data.productId,
          quantity,
          isReward,
          pointsCost,
        ],
      );

      const cartItemId = Number(inserted[0].id);

      for (const optionId of validated.optionIds) {
        await manager.query(
          `
          INSERT INTO "CartItemOptions" (cart_item_id, option_id)
          VALUES ($1, $2)
          `,
          [cartItemId, optionId],
        );
      }

      if (isReward) {
        await manager.query(
          `
          INSERT INTO "CartRewardReservations"
            (
              cart_item_id,
              user_id,
              points_reserved,
              status,
              created_at,
              updated_at
            )
          VALUES ($1, $2, $3, 'RESERVED', NOW(), NOW())
          `,
          [cartItemId, userId, pointsCost * quantity],
        );
      }

      await manager.query(
        `UPDATE "Carts" SET updated_at = NOW() WHERE id = $1`,
        [cart.id],
      );

      return this.getCartInsideTransaction(manager, userId, cart.id);
    });
  }

  private async getCartInsideTransaction(
    manager: EntityManager,
    userId: number,
    cartId: number,
  ) {
    const items = await manager.query(
      `
      SELECT
        ci.id,
        ci.product_id,
        ci.quantity,
        ci.is_reward,
        ci.points_cost,
        p.name AS product_name,
        p.image_url,
        COALESCE(bp.price, 0) AS branch_price
      FROM "CartItems" ci
      INNER JOIN "Products" p ON p.id = ci.product_id
      LEFT JOIN "BranchProducts" bp
        ON bp.product_id = ci.product_id
       AND bp.branch_id = (
         SELECT branch_id FROM "Carts" WHERE id = $1
       )
      WHERE ci.cart_id = $1
      ORDER BY ci.id
      `,
      [cartId],
    );

    const result = await Promise.all(
      items.map(async (item: any) => {
        const options = await manager.query(
          `
          SELECT
            cio.option_id,
            po.name,
            COALESCE(bop.additional_price, po.base_additional_price, 0)
              AS additional_price
          FROM "CartItemOptions" cio
          INNER JOIN "ProductOptions" po
            ON po.id = cio.option_id
          LEFT JOIN "BranchOptionPrices" bop
            ON bop.option_id = po.id
           AND bop.branch_id = (
             SELECT branch_id FROM "Carts" WHERE id = $1
           )
          WHERE cio.cart_item_id = $2
          `,
          [cartId, item.id],
        );

        const optionTotal = options.reduce(
          (sum: number, option: any) =>
            sum + Number(option.additional_price),
          0,
        );

        const unitPrice = Number(item.branch_price) + optionTotal;
        const pointsCost = Number(item.points_cost ?? 0);

        return {
          id: Number(item.id),
          productId: Number(item.product_id),
          productName: item.product_name,
          imageUrl: item.image_url,
          quantity: Number(item.quantity),
          isReward: Boolean(item.is_reward),
          pointsCost,
          options,
          unitPrice,
          subtotal: unitPrice * Number(item.quantity),
          pointsSubtotal: pointsCost * Number(item.quantity),
        };
      }),
    );

    const account = await manager.query(
      `
      SELECT total_points, current_stamps
      FROM "LoyaltyAccounts"
      WHERE user_id = $1
      `,
      [userId],
    );

    return {
      id: Number(cartId),
      items: result,
      totalAmount: result.reduce(
        (sum: number, item: any) => sum + item.subtotal,
        0,
      ),
      reservedPoints: result.reduce(
        (sum: number, item: any) => sum + item.pointsSubtotal,
        0,
      ),
      loyalty: {
        totalPoints: account.length
          ? Number(account[0].total_points)
          : 0,
        currentStamps: account.length
          ? Number(account[0].current_stamps)
          : 0,
      },
    };
  }

  async updateQuantity(
    userId: number,
    itemId: number,
    quantity: number,
  ) {
    if (!Number.isInteger(quantity) || quantity < 0 || quantity > 50) {
      throw new BadRequestException('Geçersiz ürün adedi.');
    }

    return this.dataSource.transaction(async (manager) => {
      const rows = await manager.query(
        `
        SELECT
          ci.id,
          ci.quantity,
          ci.is_reward,
          ci.points_cost,
          c.id AS cart_id
        FROM "CartItems" ci
        INNER JOIN "Carts" c ON c.id = ci.cart_id
        WHERE ci.id = $1 AND c.user_id = $2
        FOR UPDATE
        `,
        [itemId, userId],
      );

      if (!rows.length) {
        throw new NotFoundException('Sepet ürünü bulunamadı.');
      }

      const item = rows[0];
      const oldQuantity = Number(item.quantity);

      if (quantity === oldQuantity) {
        return this.getCartInsideTransaction(
          manager,
          userId,
          Number(item.cart_id),
        );
      }

      if (quantity === 0) {
        return this.removeItemInsideTransaction(
          manager,
          userId,
          item,
        );
      }

      if (Boolean(item.is_reward)) {
        const difference = quantity - oldQuantity;
        const pointsDifference =
          Number(item.points_cost) * Math.abs(difference);

        const account = await this.getLockedLoyaltyAccount(
          manager,
          userId,
        );

        if (
          difference > 0 &&
          Number(account.total_points) < pointsDifference
        ) {
          throw new BadRequestException(
            'Bu ödülden daha fazla almak için yeterli puanınız yok.',
          );
        }

        const pointsChange =
          difference > 0 ? -pointsDifference : pointsDifference;

        await manager.query(
          `
          UPDATE "LoyaltyAccounts"
          SET total_points = total_points + $2,
              updated_at = NOW()
          WHERE id = $1
          `,
          [account.id, pointsChange],
        );

        await this.addPointsTransaction(
          manager,
          Number(account.id),
          difference > 0 ? 'CART_SPEND' : 'CART_REFUND',
          pointsChange,
        );

        await manager.query(
          `
          UPDATE "CartRewardReservations"
          SET points_reserved = $2,
              updated_at = NOW()
          WHERE cart_item_id = $1
            AND status = 'RESERVED'
          `,
          [
            item.id,
            Number(item.points_cost) * quantity,
          ],
        );
      }

      await manager.query(
        `
        UPDATE "CartItems"
        SET quantity = $2
        WHERE id = $1
        `,
        [itemId, quantity],
      );

      await manager.query(
        `UPDATE "Carts" SET updated_at = NOW() WHERE id = $1`,
        [item.cart_id],
      );

      return this.getCartInsideTransaction(
        manager,
        userId,
        Number(item.cart_id),
      );
    });
  }

  async removeItem(userId: number, itemId: number) {
    return this.dataSource.transaction(async (manager) => {
      const rows = await manager.query(
        `
        SELECT
          ci.id,
          ci.quantity,
          ci.is_reward,
          ci.points_cost,
          c.id AS cart_id
        FROM "CartItems" ci
        INNER JOIN "Carts" c ON c.id = ci.cart_id
        WHERE ci.id = $1 AND c.user_id = $2
        FOR UPDATE
        `,
        [itemId, userId],
      );

      if (!rows.length) {
        throw new NotFoundException('Sepet ürünü bulunamadı.');
      }

      return this.removeItemInsideTransaction(
        manager,
        userId,
        rows[0],
      );
    });
  }

  private async removeItemInsideTransaction(
    manager: EntityManager,
    userId: number,
    item: any,
  ) {
    if (Boolean(item.is_reward)) {
      const reservation = await manager.query(
        `
        SELECT points_reserved
        FROM "CartRewardReservations"
        WHERE cart_item_id = $1
          AND status = 'RESERVED'
        FOR UPDATE
        `,
        [item.id],
      );

      if (reservation.length) {
        const pointsToRefund = Number(
          reservation[0].points_reserved,
        );

        const account = await this.getLockedLoyaltyAccount(
          manager,
          userId,
        );

        await manager.query(
          `
          UPDATE "LoyaltyAccounts"
          SET total_points = total_points + $2,
              updated_at = NOW()
          WHERE id = $1
          `,
          [account.id, pointsToRefund],
        );

        await this.addPointsTransaction(
          manager,
          Number(account.id),
          'CART_REFUND',
          pointsToRefund,
        );

        await manager.query(
          `
          UPDATE "CartRewardReservations"
          SET status = 'REFUNDED',
              updated_at = NOW()
          WHERE cart_item_id = $1
            AND status = 'RESERVED'
          `,
          [item.id],
        );
      }
    }

    await manager.query(
      `DELETE FROM "CartItems" WHERE id = $1`,
      [item.id],
    );

    await manager.query(
      `UPDATE "Carts" SET updated_at = NOW() WHERE id = $1`,
      [item.cart_id],
    );

    return this.getCartInsideTransaction(
      manager,
      userId,
      Number(item.cart_id),
    );
  }

  async clearCart(userId: number) {
    return this.dataSource.transaction(async (manager) => {
      const carts = await manager.query(
        `
        SELECT id
        FROM "Carts"
        WHERE user_id = $1
        FOR UPDATE
        `,
        [userId],
      );

      if (!carts.length) {
        return {
          id: null,
          items: [],
          totalAmount: 0,
          reservedPoints: 0,
        };
      }

      const cartId = Number(carts[0].id);

      const reservations = await manager.query(
        `
        SELECT
          r.cart_item_id,
          r.points_reserved
        FROM "CartRewardReservations" r
        INNER JOIN "CartItems" ci
          ON ci.id = r.cart_item_id
        WHERE ci.cart_id = $1
          AND r.status = 'RESERVED'
        FOR UPDATE
        `,
        [cartId],
      );

      if (reservations.length) {
        const account = await this.getLockedLoyaltyAccount(
          manager,
          userId,
        );

        const totalRefund = reservations.reduce(
          (sum: number, reservation: any) =>
            sum + Number(reservation.points_reserved),
          0,
        );

        await manager.query(
          `
          UPDATE "LoyaltyAccounts"
          SET total_points = total_points + $2,
              updated_at = NOW()
          WHERE id = $1
          `,
          [account.id, totalRefund],
        );

        await this.addPointsTransaction(
          manager,
          Number(account.id),
          'CART_REFUND',
          totalRefund,
        );

        await manager.query(
          `
          UPDATE "CartRewardReservations" r
          SET status = 'REFUNDED',
              updated_at = NOW()
          FROM "CartItems" ci
          WHERE r.cart_item_id = ci.id
            AND ci.cart_id = $1
            AND r.status = 'RESERVED'
          `,
          [cartId],
        );
      }

      await manager.query(
        `DELETE FROM "CartItems" WHERE cart_id = $1`,
        [cartId],
      );

      await manager.query(
        `UPDATE "Carts" SET updated_at = NOW() WHERE id = $1`,
        [cartId],
      );

      return {
        id: cartId,
        items: [],
        totalAmount: 0,
        reservedPoints: 0,
      };
    });
  }
}
