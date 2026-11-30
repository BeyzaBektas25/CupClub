
import {
  Injectable,
  BadRequestException,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';

import { DataSource, EntityManager } from 'typeorm';

import { Order } from './order.entity';
import { OrderItem } from './order-item.entity';
import { OrderItemOption } from './order-item-option.entity';
import { CouponRedemption } from './coupon-redemption.entity';

import { BranchProduct } from '../catalog/branch-product.entity';
import { ProductOptionGroup } from '../catalog/product-option-group.entity';
import { BranchOptionPrice } from '../catalog/branch-option-price.entity';

import { Campaign, Coupon } from '../campaigns/campaign.entity';
import { CampaignsService } from '../campaigns/campaigns.service';

import {
  LoyaltyAccount,
  LoyaltyTransaction,
} from '../loyalty/loyalty.entity';

import { OrdersGateway } from './orders.gateway';
import { OrderStateMachine } from './order-state.machine';

interface OrderItemInput {
  productId: number;
  quantity: number;
  optionIds?: number[];
  isReward?: boolean;
}

interface CreateOrderInput {
  userId: number;
  branchId: number;
  couponCode?: string;
  items: OrderItemInput[];
}

interface RewardReservationRow {
  id: number;
  cart_item_id: number;
  product_id: number;
  quantity: number;
  points_cost: number;
  points_reserved: number;
}

@Injectable()
export class OrdersService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly ordersGateway: OrdersGateway,
    private readonly campaignsService: CampaignsService,
  ) {}

  // --------------------------------------------------
  // KUPON DOĞRULAMA
  // --------------------------------------------------

  async validateCoupon(data: CreateOrderInput) {
    if (!data.couponCode?.trim()) {
      throw new BadRequestException('Lütfen bir kupon kodu giriniz.');
    }

    if (
      !Number.isInteger(data.userId) ||
      data.userId <= 0 ||
      !Number.isInteger(data.branchId) ||
      data.branchId <= 0
    ) {
      throw new BadRequestException('Geçersiz kullanıcı veya şube bilgisi.');
    }

    if (!Array.isArray(data.items) || data.items.length === 0) {
      throw new BadRequestException('Sepetiniz boş olamaz.');
    }

    return this.campaignsService.evaluateCart(
      0,
      data.couponCode,
      undefined,
      data.userId,
      {
        branchId: data.branchId,
        items: data.items,
      },
    );
  }

  // --------------------------------------------------
  // SİPARİŞ OLUŞTURMA
  // --------------------------------------------------

  async createOrder(data: CreateOrderInput) {
    if (
      !Number.isInteger(data.userId) ||
      data.userId <= 0 ||
      !Number.isInteger(data.branchId) ||
      data.branchId <= 0
    ) {
      throw new BadRequestException('Geçersiz kullanıcı veya şube bilgisi.');
    }

    if (!Array.isArray(data.items) || data.items.length === 0) {
      throw new BadRequestException('Sipariş sepeti boş olamaz.');
    }

    return this.dataSource.transaction(async (manager) => {
      const orderRepo = manager.getRepository(Order);
      const orderItemOptionRepo = manager.getRepository(OrderItemOption);
      const branchProductRepo = manager.getRepository(BranchProduct);
      const optionGroupRepo = manager.getRepository(ProductOptionGroup);
      const branchOptionPriceRepo = manager.getRepository(BranchOptionPrice);
      const couponRepo = manager.getRepository(Coupon);
      const couponRedemptionRepo = manager.getRepository(CouponRedemption);

      // Kullanıcının bu şubedeki aktif ödül rezervasyonlarını kilitle.
      const rewardReservations: RewardReservationRow[] = await manager.query(
        `
          SELECT
            rr.id,
            rr.cart_item_id,
            ci.product_id,
            ci.quantity,
            ci.points_cost,
            rr.points_reserved
          FROM "CartRewardReservations" rr
          INNER JOIN "CartItems" ci
            ON ci.id = rr.cart_item_id
          INNER JOIN "Carts" c
            ON c.id = ci.cart_id
          WHERE
            rr.user_id = $1
            AND c.user_id = $1
            AND c.branch_id = $2
            AND rr.status = 'RESERVED'
            AND rr.cart_item_id IS NOT NULL
            AND ci.is_reward = TRUE
          ORDER BY rr.id
          FOR UPDATE OF rr, ci
        `,
        [data.userId, data.branchId],
      );

      const availableReservations = [...rewardReservations];

      const orderRepoItems: OrderItem[] = [];

      const optionsToSave: {
        itemIndex: number;
        options: OrderItemOption[];
      }[] = [];

      const reservationsToTransfer: {
        reservationId: number;
        itemIndex: number;
      }[] = [];

      let totalAmount = 0;

      // ----------------------------------------------
      // ÜRÜNLERİ VE SEÇENEKLERİ DOĞRULA
      // ----------------------------------------------

      for (const item of data.items) {
        if (
          !Number.isInteger(item.productId) ||
          item.productId <= 0 ||
          !Number.isInteger(item.quantity) ||
          item.quantity <= 0
        ) {
          throw new BadRequestException('Geçersiz ürün veya adet bilgisi.');
        }

        const selectedOptionIds = item.optionIds ?? [];

        if (
          !Array.isArray(selectedOptionIds) ||
          selectedOptionIds.some(
            (id) => !Number.isInteger(id) || id <= 0,
          ) ||
          new Set(selectedOptionIds).size !== selectedOptionIds.length
        ) {
          throw new BadRequestException('Geçersiz ürün seçenekleri.');
        }

        // Ödül ürünü olup olmadığını sunucudaki sepet kaydından belirle.
        const reservationIndex = availableReservations.findIndex(
          (reservation) =>
            Number(reservation.product_id) === Number(item.productId) &&
            Number(reservation.quantity) === Number(item.quantity),
        );

        const reservation =
          item.isReward === false
            ? undefined
            : reservationIndex >= 0
              ? availableReservations[reservationIndex]
              : undefined;

        if (item.isReward === true && !reservation) {
          throw new BadRequestException(
            'Ödül ürünü için geçerli puan rezervasyonu bulunamadı. Lütfen sepetinizi yenileyin.',
          );
        }

        if (reservation) {
          if (selectedOptionIds.length > 0) {
            throw new BadRequestException(
              'Puanla alınan ödül ürünlerine seçenek eklenemez.',
            );
          }

          const expectedPoints =
            Number(reservation.points_cost) *
            Number(reservation.quantity);

          if (
            expectedPoints <= 0 ||
            Number(reservation.points_reserved) !== expectedPoints
          ) {
            throw new BadRequestException(
              'Ödül puan rezervasyonu doğrulanamadı.',
            );
          }

          const rewardOrderItem = new OrderItem();

          rewardOrderItem.product_id = item.productId;
          rewardOrderItem.quantity = item.quantity;
          rewardOrderItem.unit_price = 0;
          rewardOrderItem.is_reward = true;
          rewardOrderItem.points_cost = Number(reservation.points_cost);

          const itemIndex = orderRepoItems.length;

          orderRepoItems.push(rewardOrderItem);

          reservationsToTransfer.push({
            reservationId: Number(reservation.id),
            itemIndex,
          });

          availableReservations.splice(reservationIndex, 1);

          // Ödül ürünleri kampanya indirimi hesaplamasına fiyat eklemez.
          continue;
        }

        const branchProduct = await branchProductRepo.findOne({
          where: {
            branch_id: data.branchId,
            product_id: item.productId,
          },
        });

        if (!branchProduct || !branchProduct.is_in_stock) {
          throw new BadRequestException(
            `Ürün (ID: ${item.productId}) bu şubede mevcut değil veya stokta yok.`,
          );
        }

        const groups = await optionGroupRepo.find({
          where: {
            product_id: item.productId,
          },
          relations: {
            options: true,
          },
        });

        const availableOptions = groups.flatMap(
          (group) => group.options ?? [],
        );

        const selectedOptions = selectedOptionIds.map((optionId) => {
          const option = availableOptions.find(
            (availableOption) => availableOption.id === optionId,
          );

          if (!option) {
            throw new BadRequestException(
              `Seçenek (ID: ${optionId}) bu ürüne ait değil.`,
            );
          }

          return option;
        });

        for (const group of groups) {
          const selectedCount = selectedOptions.filter(
            (option) => option.group_id === group.id,
          ).length;

          if (
            selectedCount < group.min_selectable ||
            selectedCount > group.max_selectable
          ) {
            throw new BadRequestException(
              `${group.name} grubu için seçim sayısı geçersiz.`,
            );
          }
        }

        let optionsTotal = 0;

        const orderItemOptions: OrderItemOption[] = [];

        for (const option of selectedOptions) {
          const branchOptionPrice = await branchOptionPriceRepo.findOne({
            where: {
              branch_id: data.branchId,
              option_id: option.id,
            },
          });

          const additionalPrice =
            branchOptionPrice?.additional_price != null
              ? Number(branchOptionPrice.additional_price)
              : Number(option.base_additional_price);

          optionsTotal += additionalPrice;

          const orderItemOption = new OrderItemOption();

          orderItemOption.option_id = option.id;
          orderItemOption.additional_price = additionalPrice;

          orderItemOptions.push(orderItemOption);
        }

        const basePrice = Number(branchProduct.price);
        const unitPrice = basePrice + optionsTotal;

        const orderItem = new OrderItem();

        orderItem.product_id = item.productId;
        orderItem.quantity = item.quantity;
        orderItem.unit_price = unitPrice;
        orderItem.is_reward = false;
        orderItem.points_cost = 0;

        orderRepoItems.push(orderItem);

        if (orderItemOptions.length > 0) {
          optionsToSave.push({
            itemIndex: orderRepoItems.length - 1,
            options: orderItemOptions,
          });
        }

        totalAmount += unitPrice * item.quantity;
      }

      totalAmount = this.roundMoney(totalAmount);

      // ----------------------------------------------
      // KAMPANYA VE KUPON DEĞERLENDİRMESİ
      // ----------------------------------------------

      const normalizedCouponCode = data.couponCode?.trim().toUpperCase();

      // Ödül ürünlerini kampanya değerlendirmesine dahil etme.
      const campaignItems = data.items.filter((item) => {
        if (item.isReward === true) {
          return false;
        }

        return !rewardReservations.some(
          (reservation) =>
            Number(reservation.product_id) === Number(item.productId) &&
            Number(reservation.quantity) === Number(item.quantity),
        );
      });

      const evaluation = await this.campaignsService.evaluateCart(
        totalAmount,
        normalizedCouponCode,
        undefined,
        data.userId,
        {
          branchId: data.branchId,
          items: campaignItems,
        },
      );

      const discountAmount = this.roundMoney(
        Number(evaluation.discountAmount ?? 0),
      );

      const finalAmount = this.roundMoney(
        Math.max(0, totalAmount - discountAmount),
      );

      if (Number(evaluation.finalAmount) !== finalAmount) {
        throw new BadRequestException(
          'Kampanya tutarı doğrulanamadı. Lütfen tekrar deneyin.',
        );
      }

      // ----------------------------------------------
      // KUPON KULLANIMINI KİLİTLE
      // ----------------------------------------------

      let selectedCoupon: Coupon | null = null;

      if (normalizedCouponCode) {
        selectedCoupon = await couponRepo
          .createQueryBuilder('coupon')
          .setLock('pessimistic_write', undefined, ['coupon'])
          .leftJoinAndSelect('coupon.campaign', 'campaign')
          .where('LOWER(coupon.coupon_code) = LOWER(:couponCode)', {
            couponCode: normalizedCouponCode,
          })
          .getOne();

        if (
          !selectedCoupon ||
          !selectedCoupon.is_active ||
          selectedCoupon.used_count >= selectedCoupon.usage_limit
        ) {
          throw new BadRequestException('Kupon artık kullanılamıyor.');
        }

        const existingRedemption = await couponRedemptionRepo.findOne({
          where: {
            coupon_id: selectedCoupon.id,
            user_id: data.userId,
          },
        });

        if (existingRedemption) {
          throw new BadRequestException('Bu kuponu daha önce kullandınız.');
        }

        if (
          !selectedCoupon.campaign ||
          selectedCoupon.campaign.id !== evaluation.campaignId
        ) {
          throw new BadRequestException('Kupon kampanyası doğrulanamadı.');
        }
      }

      // ----------------------------------------------
      // SİPARİŞİ KAYDET
      // ----------------------------------------------

      const order = orderRepo.create({
        order_number: 'CC-' + Date.now().toString().slice(-6),
        user_id: data.userId,
        branch_id: data.branchId,
        campaign_id: evaluation.campaignId ?? null,
        total_amount: totalAmount,
        discount_amount: discountAmount,
        final_amount: finalAmount,
        status: 'Pending',
        items: orderRepoItems,
      });

      const savedOrder = await orderRepo.save(order);

      // ----------------------------------------------
      // ÜRÜN SEÇENEKLERİNİ KAYDET
      // ----------------------------------------------

      for (const entry of optionsToSave) {
        const savedItem = savedOrder.items[entry.itemIndex];

        if (!savedItem?.id) {
          throw new Error('Sipariş ürün satırı kaydedilemedi.');
        }

        for (const option of entry.options) {
          option.order_item_id = savedItem.id;
        }

        await orderItemOptionRepo.save(entry.options);
      }

      // ----------------------------------------------
      // ÖDÜL REZERVASYONLARINI SİPARİŞE AKTAR
      // ----------------------------------------------

      for (const transfer of reservationsToTransfer) {
        const savedItem = savedOrder.items[transfer.itemIndex];

        if (!savedItem?.id) {
          throw new Error('Ödül sipariş satırı kaydedilemedi.');
        }

        const result = await manager.query(
          `
            UPDATE "CartRewardReservations"
            SET
              cart_item_id = NULL,
              order_id = $1,
              order_item_id = $2,
              status = 'CONSUMED',
              updated_at = NOW()
            WHERE
              id = $3
              AND user_id = $4
              AND status = 'RESERVED'
          `,
          [
            savedOrder.id,
            savedItem.id,
            transfer.reservationId,
            data.userId,
          ],
        );

        if (!result || result[1] === 0) {
          throw new BadRequestException(
            'Ödül puan rezervasyonu siparişe aktarılamadı.',
          );
        }
      }

      // ----------------------------------------------
      // KUPON KULLANIM KAYDI
      // ----------------------------------------------

      if (selectedCoupon) {
        const redemption = couponRedemptionRepo.create({
          coupon_id: selectedCoupon.id,
          order_id: savedOrder.id,
          user_id: data.userId,
        });

        await couponRedemptionRepo.save(redemption);

        selectedCoupon.used_count += 1;

        await couponRepo.save(selectedCoupon);
      }

      // ----------------------------------------------
      // TAM SİPARİŞ BİLGİSİNİ DÖNDÜR
      // ----------------------------------------------

      const completeOrder = await orderRepo.findOne({
        where: {
          id: savedOrder.id,
        },
        relations: {
          items: {
            options: true,
          },
        },
      });

      if (!completeOrder) {
        throw new Error('Oluşturulan sipariş tekrar okunamadı.');
      }

      return completeOrder;
    });
  }

  // --------------------------------------------------
  // MÜŞTERİNİN KENDİ SİPARİŞLERİ
  // --------------------------------------------------

  async getMyOrders(userId: number) {
    if (!Number.isInteger(userId) || userId <= 0) {
      throw new BadRequestException('Geçersiz kullanıcı bilgisi.');
    }

    return this.dataSource.getRepository(Order).find({
      where: {
        user_id: userId,
      },
      relations: {
        items: {
          product: true,
          options: true,
        },
      },
      order: {
        created_at: 'DESC',
      },
    });
  }

  // --------------------------------------------------
  // MÜŞTERİ SİPARİŞ İPTALİ
  // --------------------------------------------------

  async cancelOrder(orderId: number, userId: number) {
    if (
      !Number.isInteger(orderId) ||
      orderId <= 0 ||
      !Number.isInteger(userId) ||
      userId <= 0
    ) {
      throw new BadRequestException('Geçersiz sipariş veya kullanıcı bilgisi.');
    }

    const cancelledOrder = await this.dataSource.transaction(
      async (manager) => {
        const orderRepo = manager.getRepository(Order);

        const order = await orderRepo.findOne({
          where: {
            id: orderId,
          },
          lock: {
            mode: 'pessimistic_write',
          },
        });

        if (!order) {
          throw new NotFoundException('Sipariş bulunamadı.');
        }

        if (order.user_id !== userId) {
          throw new BadRequestException(
            'Bu siparişi iptal etme yetkiniz yok.',
          );
        }

        const cancellableStatuses = [
          'Pending',
          'Accepted',
          'Preparing',
          'Ready',
        ];

        if (!cancellableStatuses.includes(order.status)) {
          throw new BadRequestException(
            'Bu sipariş mevcut durumunda iptal edilemez.',
          );
        }

        order.status = 'Cancelled';

        const savedOrder = await orderRepo.save(order);

        await this.releaseCouponForOrder(manager, savedOrder.id);

        await this.refundRewardReservationsForOrder(
          manager,
          savedOrder.user_id,
          savedOrder.id,
        );

        await this.reverseLoyaltyForOrder(
          manager,
          savedOrder.user_id,
          savedOrder.id,
        );

        return savedOrder;
      },
    );

    this.ordersGateway.notifyOrderStatusChanged(
      cancelledOrder.id,
      cancelledOrder.branch_id,
      cancelledOrder.status,
    );

    return cancelledOrder;
  }

  // --------------------------------------------------
  // ÖDÜL PUANLARINI İPTALDE İADE ET
  // --------------------------------------------------

  private async refundRewardReservationsForOrder(
    manager: EntityManager,
    userId: number,
    orderId: number,
  ) {
    const reservations: {
      id: number;
      points_reserved: number;
    }[] = await manager.query(
      `
        SELECT id, points_reserved
        FROM "CartRewardReservations"
        WHERE
          order_id = $1
          AND user_id = $2
          AND status = 'CONSUMED'
        FOR UPDATE
      `,
      [orderId, userId],
    );

    if (reservations.length === 0) {
      return;
    }

    const totalRefund = reservations.reduce(
      (total, reservation) =>
        total + Number(reservation.points_reserved),
      0,
    );

    if (!Number.isInteger(totalRefund) || totalRefund <= 0) {
      throw new BadRequestException(
        'Ödül puan iade miktarı geçersiz.',
      );
    }

    const accountRepo = manager.getRepository(LoyaltyAccount);
    const transactionRepo = manager.getRepository(LoyaltyTransaction);

    const account = await accountRepo.findOne({
      where: {
        user_id: userId,
      },
      lock: {
        mode: 'pessimistic_write',
      },
    });

    if (!account) {
      throw new NotFoundException('Sadakat hesabı bulunamadı.');
    }

    account.total_points =
      Number(account.total_points) + totalRefund;

    await accountRepo.save(account);

    for (const reservation of reservations) {
      const refundTransaction = transactionRepo.create({
        loyalty_account_id: account.id,
        order_id: orderId,
        transaction_type: 'CART_REFUND',
        points_changed: Number(reservation.points_reserved),
        stamps_changed: 0,
      });

      await transactionRepo.save(refundTransaction);

      await manager.query(
        `
          UPDATE "CartRewardReservations"
          SET
            status = 'REFUNDED',
            updated_at = NOW()
          WHERE
            id = $1
            AND status = 'CONSUMED'
        `,
        [reservation.id],
      );
    }
  }

  // --------------------------------------------------
  // İPTALDE KUPON KULLANIMINI GERİ AL
  // --------------------------------------------------

  private async releaseCouponForOrder(
    manager: EntityManager,
    orderId: number,
  ) {
    const redemptionRepo = manager.getRepository(CouponRedemption);
    const couponRepo = manager.getRepository(Coupon);

    const redemption = await redemptionRepo.findOne({
      where: {
        order_id: orderId,
      },
      lock: {
        mode: 'pessimistic_write',
      },
    });

    if (!redemption) {
      return;
    }

    const coupon = await couponRepo.findOne({
      where: {
        id: redemption.coupon_id,
      },
      lock: {
        mode: 'pessimistic_write',
      },
    });

    if (!coupon) {
      throw new NotFoundException('Siparişin kupon kaydı bulunamadı.');
    }

    coupon.used_count = Math.max(0, coupon.used_count - 1);

    await couponRepo.save(coupon);
    await redemptionRepo.remove(redemption);
  }

  // --------------------------------------------------
  // İPTALDE KAZANILAN PUAN VE DAMGAYI GERİ AL
  // --------------------------------------------------

  private async reverseLoyaltyForOrder(
    manager: EntityManager,
    userId: number,
    orderId: number,
  ) {
    const accountRepo = manager.getRepository(LoyaltyAccount);
    const transactionRepo = manager.getRepository(LoyaltyTransaction);

    const earnTransaction = await transactionRepo.findOne({
      where: {
        order_id: orderId,
        transaction_type: 'EARN',
      },
      lock: {
        mode: 'pessimistic_write',
      },
    });

    if (!earnTransaction) {
      return;
    }

    const existingReversal = await transactionRepo.findOne({
      where: {
        order_id: orderId,
        transaction_type: 'REVERSAL',
      },
    });

    if (existingReversal) {
      return;
    }

    const account = await accountRepo.findOne({
      where: {
        user_id: userId,
      },
      lock: {
        mode: 'pessimistic_write',
      },
    });

    if (!account) {
      throw new NotFoundException('Sadakat hesabı bulunamadı.');
    }

    account.total_points = Math.max(
      0,
      Number(account.total_points) -
        Number(earnTransaction.points_changed),
    );

    account.current_stamps = Math.max(
      0,
      Number(account.current_stamps) -
        Number(earnTransaction.stamps_changed),
    );

    await accountRepo.save(account);

    const reversalTransaction = transactionRepo.create({
      loyalty_account_id: account.id,
      order_id: orderId,
      transaction_type: 'REVERSAL',
      points_changed: -Number(earnTransaction.points_changed),
      stamps_changed: -Number(earnTransaction.stamps_changed),
    });

    await transactionRepo.save(reversalTransaction);
  }

  // --------------------------------------------------
  // ŞUBE SİPARİŞLERİ
  // --------------------------------------------------

  getBranchOrders(branchId: number) {
    return this.dataSource.getRepository(Order).find({
      where: {
        branch_id: branchId,
      },
      relations: {
        items: {
          product: true,
          options: true,
        },
      },
      order: {
        created_at: 'DESC',
      },
    });
  }

  // --------------------------------------------------
  // ŞUBE SİPARİŞ DURUMU GÜNCELLEME
  // --------------------------------------------------

  async updateStatus(
    orderId: number,
    status: string,
    user: { roles: string[]; branchId: number | null },
  ) {
    const allowedStatuses = [
      'Pending',
      'Accepted',
      'Preparing',
      'Ready',
      'Delivered',
      'Cancelled',
    ];

    if (!allowedStatuses.includes(status)) {
      throw new BadRequestException('Geçersiz sipariş durumu.');
    }

    const updatedOrder = await this.dataSource.transaction(
      async (manager) => {
        const orderRepo = manager.getRepository(Order);

        const order = await orderRepo.findOne({
          where: {
            id: orderId,
          },
          lock: {
            mode: 'pessimistic_write',
          },
        });

        if (!order) {
          throw new NotFoundException('Sipariş bulunamadı.');
        }

        const isCentralAdmin = user.roles.includes('CENTRAL_ADMIN');
        const isBranchStaff = user.roles.includes('BRANCH_STAFF');

        if (
          !isCentralAdmin &&
          (!isBranchStaff ||
            !user.branchId ||
            Number(user.branchId) !== Number(order.branch_id))
        ) {
          throw new ForbiddenException(
            'Bu sipariş üzerinde işlem yapma yetkiniz bulunmuyor.',
          );
        }

        if (order.status === 'Cancelled' || order.status === 'Delivered') {
          throw new BadRequestException(
            'Tamamlanmış veya iptal edilmiş siparişin durumu değiştirilemez.',
          );
        }

        OrderStateMachine.validateTransition(order.status, status);

        const previousStatus = order.status;

        order.status = status;

        const savedOrder = await orderRepo.save(order);

        if (status === 'Cancelled') {
          await this.releaseCouponForOrder(manager, savedOrder.id);

          await this.refundRewardReservationsForOrder(
            manager,
            savedOrder.user_id,
            savedOrder.id,
          );

          await this.reverseLoyaltyForOrder(
            manager,
            savedOrder.user_id,
            savedOrder.id,
          );
        }

        if (status === 'Delivered' && previousStatus !== 'Delivered') {
          await this.earnLoyaltyForOrder(
            manager,
            savedOrder.user_id,
            savedOrder.id,
            Number(savedOrder.final_amount),
            savedOrder.created_at,
            savedOrder.branch_id,
          );
        }

        return savedOrder;
      },
    );

    this.ordersGateway.notifyOrderStatusChanged(
      updatedOrder.id,
      updatedOrder.branch_id,
      updatedOrder.status,
    );

    return updatedOrder;
  }

  // --------------------------------------------------
  // İSTANBUL TARİH BİLGİSİ
  // --------------------------------------------------

  private getIstanbulWeekday(date: Date): number {
    const weekday = new Intl.DateTimeFormat('en-US', {
      timeZone: 'Europe/Istanbul',
      weekday: 'short',
    }).format(date);

    const weekdayMap: Record<string, number> = {
      Mon: 1,
      Tue: 2,
      Wed: 3,
      Thu: 4,
      Fri: 5,
      Sat: 6,
      Sun: 7,
    };

    return weekdayMap[weekday] ?? 0;
  }

  // --------------------------------------------------
  // HAFTA SONU EK PUANINI HESAPLA
  // --------------------------------------------------

  private async getWeekendBonusPoints(
    manager: EntityManager,
    orderAmount: number,
    orderDate: Date,
    branchId: number,
  ): Promise<number> {
    const weekday = this.getIstanbulWeekday(orderDate);

    if (weekday !== 6 && weekday !== 7) {
      return 0;
    }

    const campaignRepo = manager.getRepository(Campaign);

    const campaigns = await campaignRepo.find({
      where: {
        is_active: true,
      },
      relations: {
        rules: true,
      },
    });

    const matchingCampaign = campaigns.find((campaign) => {
      if (campaign.branch_id !== null && campaign.branch_id !== branchId) {
        return false;
      }

      if (
        orderDate < new Date(campaign.start_date) ||
        orderDate > new Date(campaign.end_date)
      ) {
        return false;
      }

      if (orderAmount < Number(campaign.min_cart_amount)) {
        return false;
      }

      const bonusRule = campaign.rules?.find(
        (rule) => rule.rule_type.toUpperCase() === 'BONUS_POINTS',
      );

      if (!bonusRule) {
        return false;
      }

      const weekdayRule = campaign.rules?.find(
        (rule) => rule.rule_type.toUpperCase() === 'WEEKDAYS',
      );

      if (weekdayRule) {
        const allowedDays = weekdayRule.rule_value
          .split(',')
          .map((value) => Number(value.trim()));

        if (!allowedDays.includes(weekday)) {
          return false;
        }
      }

      return true;
    });

    if (!matchingCampaign) {
      return 0;
    }

    const bonusRule = matchingCampaign.rules.find(
      (rule) => rule.rule_type.toUpperCase() === 'BONUS_POINTS',
    );

    const bonusPoints = Number(bonusRule?.rule_value ?? 0);

    if (!Number.isInteger(bonusPoints) || bonusPoints <= 0) {
      return 0;
    }

    return bonusPoints;
  }

  // --------------------------------------------------
  // TESLİM EDİLEN SİPARİŞTEN PUAN VE DAMGA KAZAN
  // --------------------------------------------------

  private async earnLoyaltyForOrder(
    manager: EntityManager,
    userId: number,
    orderId: number,
    orderAmount: number,
    orderDate: Date,
    branchId: number,
  ) {
    const accountRepo = manager.getRepository(LoyaltyAccount);
    const transactionRepo = manager.getRepository(LoyaltyTransaction);

    const existingTransaction = await transactionRepo.findOne({
      where: {
        order_id: orderId,
        transaction_type: 'EARN',
      },
    });

    if (existingTransaction) {
      return;
    }

    let account = await accountRepo.findOne({
      where: {
        user_id: userId,
      },
      lock: {
        mode: 'pessimistic_write',
      },
    });

    if (!account) {
      account = accountRepo.create({
        user_id: userId,
        total_points: 0,
        current_stamps: 0,
      });
    }

    const basePoints = Math.floor(orderAmount * 0.1);

    const bonusPoints = await this.getWeekendBonusPoints(
      manager,
      orderAmount,
      orderDate,
      branchId,
    );

    const earnedPoints = basePoints + bonusPoints;
    const earnedStamps = 1;

    account.total_points =
      Number(account.total_points) + earnedPoints;

    account.current_stamps =
      Number(account.current_stamps) + earnedStamps;

    const savedAccount = await accountRepo.save(account);

    const earnTransaction = transactionRepo.create({
      loyalty_account_id: savedAccount.id,
      order_id: orderId,
      transaction_type: 'EARN',
      points_changed: earnedPoints,
      stamps_changed: earnedStamps,
    });

    await transactionRepo.save(earnTransaction);
  }

  // --------------------------------------------------
  // PARA HESAPLAMA YARDIMCISI
  // --------------------------------------------------

  private roundMoney(amount: number): number {
    return Number(amount.toFixed(2));
  }
}
