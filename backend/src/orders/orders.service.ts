
import {
  Injectable,
  BadRequestException,
  NotFoundException,
} from '@nestjs/common';

import { DataSource, EntityManager } from 'typeorm';

import { Order } from './order.entity';
import { OrderItem } from './order-item.entity';
import { OrderItemOption } from './order-item-option.entity';
import { CouponRedemption } from './coupon-redemption.entity';

import { BranchProduct } from '../catalog/branch-product.entity';
import { ProductOptionGroup } from '../catalog/product-option-group.entity';
import { BranchOptionPrice } from '../catalog/branch-option-price.entity';

import {
  Campaign,
  Coupon,
} from '../campaigns/campaign.entity';

import {
  LoyaltyAccount,
  LoyaltyTransaction,
} from '../loyalty/loyalty.entity';

import { OrdersGateway } from './orders.gateway';

interface OrderItemInput {
  productId: number;
  quantity: number;
  optionIds?: number[];
}

interface CreateOrderInput {
  userId: number;
  branchId: number;
  couponCode?: string;
  items: OrderItemInput[];
}

@Injectable()
export class OrdersService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly ordersGateway: OrdersGateway,
  ) {}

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
      throw new BadRequestException(
        'Geçersiz kullanıcı veya şube bilgisi.',
      );
    }

    if (!Array.isArray(data.items) || data.items.length === 0) {
      throw new BadRequestException(
        'Sipariş sepeti boş olamaz.',
      );
    }

    return this.dataSource.transaction(async (manager) => {
      const orderRepo = manager.getRepository(Order);
      const orderItemOptionRepo =
        manager.getRepository(OrderItemOption);
      const branchProductRepo =
        manager.getRepository(BranchProduct);
      const optionGroupRepo =
        manager.getRepository(ProductOptionGroup);
      const branchOptionPriceRepo =
        manager.getRepository(BranchOptionPrice);
      const couponRepo = manager.getRepository(Coupon);
      const campaignRepo = manager.getRepository(Campaign);
      const couponRedemptionRepo =
        manager.getRepository(CouponRedemption);

      let totalAmount = 0;

      const orderItems: OrderItem[] = [];

      const optionsToSave: {
        itemIndex: number;
        options: OrderItemOption[];
      }[] = [];

      // Ürün ve seçenek fiyatlarını backend üzerinden hesapla.
      for (const item of data.items) {
        if (
          !Number.isInteger(item.productId) ||
          item.productId <= 0 ||
          !Number.isInteger(item.quantity) ||
          item.quantity <= 0
        ) {
          throw new BadRequestException(
            'Geçersiz ürün veya adet bilgisi.',
          );
        }

        const selectedOptionIds = item.optionIds ?? [];

        if (
          !Array.isArray(selectedOptionIds) ||
          selectedOptionIds.some(
            (id) => !Number.isInteger(id) || id <= 0,
          ) ||
          new Set(selectedOptionIds).size !==
            selectedOptionIds.length
        ) {
          throw new BadRequestException(
            'Geçersiz ürün seçenekleri.',
          );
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
          where: { product_id: item.productId },
          relations: { options: true },
        });

        const availableOptions = groups.flatMap(
          (group) => group.options ?? [],
        );

        const selectedOptions = selectedOptionIds.map(
          (optionId) => {
            const option = availableOptions.find(
              (availableOption) =>
                availableOption.id === optionId,
            );

            if (!option) {
              throw new BadRequestException(
                `Seçenek (ID: ${optionId}) bu ürüne ait değil.`,
              );
            }

            return option;
          },
        );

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
          const branchOptionPrice =
            await branchOptionPriceRepo.findOne({
              where: {
                branch_id: data.branchId,
                option_id: option.id,
              },
            });

          const additionalPrice =
            branchOptionPrice?.additional_price != null
              ? Number(
                  branchOptionPrice.additional_price,
                )
              : Number(option.base_additional_price);

          optionsTotal += additionalPrice;

          const orderItemOption = new OrderItemOption();
          orderItemOption.option_id = option.id;
          orderItemOption.additional_price =
            additionalPrice;

          orderItemOptions.push(orderItemOption);
        }

        const basePrice = Number(branchProduct.price);
        const unitPrice = basePrice + optionsTotal;

        const orderItem = new OrderItem();
        orderItem.product_id = item.productId;
        orderItem.quantity = item.quantity;
        orderItem.unit_price = unitPrice;

        orderItems.push(orderItem);

        if (orderItemOptions.length > 0) {
          optionsToSave.push({
            itemIndex: orderItems.length - 1,
            options: orderItemOptions,
          });
        }

        totalAmount += unitPrice * item.quantity;
      }

      totalAmount = this.roundMoney(totalAmount);

      // Kupon ve kampanya doğrulaması.
      let discountAmount = 0;
      let selectedCoupon: Coupon | null = null;
      let selectedCampaign: Campaign | null = null;

      const normalizedCouponCode =
        data.couponCode?.trim().toUpperCase();

      if (normalizedCouponCode) {
        selectedCoupon = await couponRepo
          .createQueryBuilder('coupon')
          .setLock('pessimistic_write', undefined, [
            'coupon',
          ])
          .leftJoinAndSelect(
            'coupon.campaign',
            'campaign',
          )
          .leftJoinAndSelect(
            'campaign.rules',
            'rules',
          )
          .where(
            'LOWER(coupon.coupon_code) = LOWER(:couponCode)',
            { couponCode: normalizedCouponCode },
          )
          .getOne();

        if (
          !selectedCoupon ||
          !selectedCoupon.is_active ||
          selectedCoupon.used_count >=
            selectedCoupon.usage_limit
        ) {
          throw new BadRequestException(
            'Geçersiz veya kullanım limiti dolmuş kupon kodu.',
          );
        }

        const existingRedemption =
          await couponRedemptionRepo.findOne({
            where: {
              coupon_id: selectedCoupon.id,
              user_id: data.userId,
            },
          });

        if (existingRedemption) {
          throw new BadRequestException(
            'Bu kuponu daha önce kullandınız.',
          );
        }

        const campaign = selectedCoupon.campaign;
        selectedCampaign = campaign;

        const now = new Date();

        if (
          !campaign ||
          !campaign.is_active ||
          now < new Date(campaign.start_date) ||
          now > new Date(campaign.end_date)
        ) {
          throw new BadRequestException(
            'Bu kuponun bağlı olduğu kampanya aktif değil.',
          );
        }

        if (
          totalAmount <
          Number(campaign.min_cart_amount)
        ) {
          throw new BadRequestException(
            `Bu kuponu kullanmak için sepet tutarı en az ${Number(campaign.min_cart_amount)} TL olmalıdır.`,
          );
        }

        const rule = campaign.rules?.[0];

        if (!rule) {
          throw new BadRequestException(
            'Kupon kampanyasının indirim kuralı tanımlanmamış.',
          );
        }

        const ruleValue = Number(rule.rule_value);

        if (
          !Number.isFinite(ruleValue) ||
          ruleValue < 0
        ) {
          throw new BadRequestException(
            'Kampanya indirim kuralı geçersiz.',
          );
        }

        if (rule.rule_type === 'DISCOUNT_PERCENT') {
          if (ruleValue > 100) {
            throw new BadRequestException(
              'Yüzdelik indirim 100 değerinden büyük olamaz.',
            );
          }

          discountAmount =
            (totalAmount * ruleValue) / 100;
        } else if (
          rule.rule_type === 'DISCOUNT_FIXED'
        ) {
          discountAmount = ruleValue;
        } else {
          throw new BadRequestException(
            'Bu kampanya türü sipariş kuponu olarak desteklenmiyor.',
          );
        }

        discountAmount = this.roundMoney(
          Math.min(discountAmount, totalAmount),
        );
      } else {
        const now = new Date();

        const activeCampaigns = await campaignRepo
          .createQueryBuilder('campaign')
          .leftJoinAndSelect(
            'campaign.rules',
            'rules',
          )
          .where('campaign.is_active = :isActive', {
            isActive: true,
          })
          .andWhere('campaign.start_date <= :now', {
            now,
          })
          .andWhere('campaign.end_date >= :now', {
            now,
          })
          .orderBy('campaign.priority', 'DESC')
          .getMany();

        const previousOrder = await orderRepo.findOne({
          where: { user_id: data.userId },
          select: { id: true },
        });

        const hasPreviousOrder =
          previousOrder !== null;

        const matchingCampaign =
          activeCampaigns.find((campaign) => {
            if (
              totalAmount <
              Number(campaign.min_cart_amount)
            ) {
              return false;
            }

            const ruleType =
              campaign.rules?.[0]?.rule_type;

            if (ruleType === 'FIRST_ORDER') {
              return !hasPreviousOrder;
            }

            return (
              ruleType === 'DISCOUNT_PERCENT' ||
              ruleType === 'DISCOUNT_FIXED'
            );
          });

        if (matchingCampaign) {
          selectedCampaign = matchingCampaign;

          const rule = matchingCampaign.rules?.[0];

          if (!rule) {
            throw new BadRequestException(
              'Kampanyanın indirim kuralı tanımlanmamış.',
            );
          }

          const ruleValue = Number(rule.rule_value);

          if (
            !Number.isFinite(ruleValue) ||
            ruleValue < 0
          ) {
            throw new BadRequestException(
              'Kampanya indirim kuralı geçersiz.',
            );
          }

          if (
            rule.rule_type === 'DISCOUNT_PERCENT' ||
            rule.rule_type === 'FIRST_ORDER'
          ) {
            if (ruleValue > 100) {
              throw new BadRequestException(
                'Yüzdelik indirim 100 değerinden büyük olamaz.',
              );
            }

            discountAmount =
              (totalAmount * ruleValue) / 100;
          } else if (
            rule.rule_type === 'DISCOUNT_FIXED'
          ) {
            discountAmount = ruleValue;
          } else {
            throw new BadRequestException(
              'Bu kampanya türü siparişlerde desteklenmiyor.',
            );
          }

          discountAmount = this.roundMoney(
            Math.min(discountAmount, totalAmount),
          );
        }
      }

      const finalAmount = this.roundMoney(
        Math.max(0, totalAmount - discountAmount),
      );

      const order = orderRepo.create({
        order_number:
          'CC-' + Date.now().toString().slice(-6),
        user_id: data.userId,
        branch_id: data.branchId,
        campaign_id: selectedCampaign?.id ?? null,
        total_amount: totalAmount,
        discount_amount: discountAmount,
        final_amount: finalAmount,
        status: 'Pending',
        items: orderItems,
      });

      const savedOrder = await orderRepo.save(order);

      // Ürün seçeneklerini kaydedilen satırlara bağla.
      for (const entry of optionsToSave) {
        const savedItem =
          savedOrder.items[entry.itemIndex];

        if (!savedItem?.id) {
          throw new Error(
            'Sipariş ürün satırı kaydedilemedi.',
          );
        }

        for (const option of entry.options) {
          option.order_item_id = savedItem.id;
        }

        await orderItemOptionRepo.save(
          entry.options,
        );
      }

      // Kupon kullanım kaydını oluştur.
      if (selectedCoupon) {
        const redemption =
          couponRedemptionRepo.create({
            coupon_id: selectedCoupon.id,
            order_id: savedOrder.id,
            user_id: data.userId,
          });

        await couponRedemptionRepo.save(redemption);

        selectedCoupon.used_count += 1;
        await couponRepo.save(selectedCoupon);
      }

      const completeOrder = await orderRepo.findOne({
        where: { id: savedOrder.id },
        relations: {
          items: {
            options: true,
          },
        },
      });

      if (!completeOrder) {
        throw new Error(
          'Oluşturulan sipariş tekrar okunamadı.',
        );
      }

      return completeOrder;
    });
  }

  // --------------------------------------------------
  // MÜŞTERİNİN KENDİ SİPARİŞLERİ
  // --------------------------------------------------

  async getMyOrders(userId: number) {
    if (!Number.isInteger(userId) || userId <= 0) {
      throw new BadRequestException(
        'Geçersiz kullanıcı bilgisi.',
      );
    }

    return this.dataSource.getRepository(Order).find({
      where: { user_id: userId },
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

  async cancelOrder(
    orderId: number,
    userId: number,
  ) {
    if (
      !Number.isInteger(orderId) ||
      orderId <= 0 ||
      !Number.isInteger(userId) ||
      userId <= 0
    ) {
      throw new BadRequestException(
        'Geçersiz sipariş veya kullanıcı bilgisi.',
      );
    }

    const cancelledOrder =
      await this.dataSource.transaction(
        async (manager) => {
          const orderRepo =
            manager.getRepository(Order);

          const order = await orderRepo.findOne({
            where: { id: orderId },
            lock: {
              mode: 'pessimistic_write',
            },
          });

          if (!order) {
            throw new NotFoundException(
              'Sipariş bulunamadı.',
            );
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

          if (
            !cancellableStatuses.includes(
              order.status,
            )
          ) {
            throw new BadRequestException(
              'Bu sipariş mevcut durumunda iptal edilemez.',
            );
          }

          order.status = 'Cancelled';

          const savedOrder =
            await orderRepo.save(order);

          await this.releaseCouponForOrder(
            manager,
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

    // Bildirim yalnızca transaction başarılı olduktan sonra gönderilir.
    this.ordersGateway.notifyOrderStatusChanged(
      cancelledOrder.id,
      cancelledOrder.branch_id,
      cancelledOrder.status,
    );

    return cancelledOrder;
  }

  // --------------------------------------------------
  // İPTALDE KUPON KULLANIMINI GERİ AL
  // --------------------------------------------------

  private async releaseCouponForOrder(
    manager: EntityManager,
    orderId: number,
  ) {
    const redemptionRepo =
      manager.getRepository(CouponRedemption);

    const couponRepo =
      manager.getRepository(Coupon);

    const redemption =
      await redemptionRepo.findOne({
        where: { order_id: orderId },
        lock: {
          mode: 'pessimistic_write',
        },
      });

    // Siparişte kupon kullanılmamışsa yapılacak işlem yok.
    if (!redemption) {
      return;
    }

    const coupon = await couponRepo.findOne({
      where: { id: redemption.coupon_id },
      lock: {
        mode: 'pessimistic_write',
      },
    });

    if (!coupon) {
      throw new NotFoundException(
        'Siparişin kupon kaydı bulunamadı.',
      );
    }

    coupon.used_count = Math.max(
      0,
      coupon.used_count - 1,
    );

    await couponRepo.save(coupon);

    // Benzersiz (coupon_id, user_id) kaydının
    // yeniden kullanılabilmesi için silinmesi gerekir.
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
    const accountRepo =
      manager.getRepository(LoyaltyAccount);

    const transactionRepo =
      manager.getRepository(LoyaltyTransaction);

    const earnTransaction =
      await transactionRepo.findOne({
        where: {
          order_id: orderId,
          transaction_type: 'EARN',
        },
        lock: {
          mode: 'pessimistic_write',
        },
      });

    // Sipariş henüz puan kazandırmadıysa işlem yapma.
    if (!earnTransaction) {
      return;
    }

    const existingReversal =
      await transactionRepo.findOne({
        where: {
          order_id: orderId,
          transaction_type: 'REVERSAL',
        },
      });

    if (existingReversal) {
      return;
    }

    const account = await accountRepo.findOne({
      where: { user_id: userId },
      lock: {
        mode: 'pessimistic_write',
      },
    });

    if (!account) {
      throw new NotFoundException(
        'Sadakat hesabı bulunamadı.',
      );
    }

    account.total_points = Math.max(
      0,
      account.total_points -
        earnTransaction.points_changed,
    );

    account.current_stamps = Math.max(
      0,
      account.current_stamps -
        earnTransaction.stamps_changed,
    );

    await accountRepo.save(account);

    const reversalTransaction =
      transactionRepo.create({
        loyalty_account_id: account.id,
        order_id: orderId,
        transaction_type: 'REVERSAL',
        points_changed:
          -earnTransaction.points_changed,
        stamps_changed:
          -earnTransaction.stamps_changed,
      });

    await transactionRepo.save(
      reversalTransaction,
    );
  }

  // --------------------------------------------------
  // ŞUBE SİPARİŞLERİ
  // --------------------------------------------------

  getBranchOrders(branchId: number) {
    return this.dataSource.getRepository(Order).find({
      where: { branch_id: branchId },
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
  // ŞUBE DURUM GÜNCELLEMESİ
  // --------------------------------------------------

  async updateStatus(
    orderId: number,
    status: string,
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
      throw new BadRequestException(
        'Geçersiz sipariş durumu.',
      );
    }

    const updatedOrder =
      await this.dataSource.transaction(
        async (manager) => {
          const orderRepo =
            manager.getRepository(Order);

          const order = await orderRepo.findOne({
            where: { id: orderId },
            lock: {
              mode: 'pessimistic_write',
            },
          });

          if (!order) {
            throw new NotFoundException(
              'Sipariş bulunamadı.',
            );
          }

          if (
            order.status === 'Cancelled' ||
            order.status === 'Delivered'
          ) {
            throw new BadRequestException(
              'Tamamlanmış veya iptal edilmiş siparişin durumu değiştirilemez.',
            );
          }

          const previousStatus = order.status;

          order.status = status;

          const savedOrder =
            await orderRepo.save(order);

          // Şube tarafından iptal edilirse de
          // kupon ve sadakat kayıtlarını geri al.
          if (status === 'Cancelled') {
            await this.releaseCouponForOrder(
              manager,
              savedOrder.id,
            );

            await this.reverseLoyaltyForOrder(
              manager,
              savedOrder.user_id,
              savedOrder.id,
            );
          }

          // Sipariş ilk kez Delivered olduğunda puan ve damga kazan.
          if (
            status === 'Delivered' &&
            previousStatus !== 'Delivered'
          ) {
            await this.earnLoyaltyForOrder(
              manager,
              savedOrder.user_id,
              savedOrder.id,
              Number(savedOrder.final_amount),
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
  // TAMAMLANAN SİPARİŞTEN PUAN VE DAMGA KAZAN
  // --------------------------------------------------

  private async earnLoyaltyForOrder(
    manager: EntityManager,
    userId: number,
    orderId: number,
    orderAmount: number,
  ) {
    const accountRepo =
      manager.getRepository(LoyaltyAccount);

    const transactionRepo =
      manager.getRepository(LoyaltyTransaction);

    const existingTransaction =
      await transactionRepo.findOne({
        where: {
          order_id: orderId,
          transaction_type: 'EARN',
        },
      });

    // Aynı siparişten ikinci kez puan kazanılmasını önle.
    if (existingTransaction) {
      return;
    }

    let account = await accountRepo.findOne({
      where: { user_id: userId },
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

    const earnedPoints = Math.floor(
      orderAmount * 0.1,
    );

    const earnedStamps = 1;

    account.total_points += earnedPoints;
    account.current_stamps += earnedStamps;

    const savedAccount =
      await accountRepo.save(account);

    const earnTransaction =
      transactionRepo.create({
        loyalty_account_id: savedAccount.id,
        order_id: orderId,
        transaction_type: 'EARN',
        points_changed: earnedPoints,
        stamps_changed: earnedStamps,
      });

    await transactionRepo.save(earnTransaction);
  }

  // --------------------------------------------------
  // YARDIMCI
  // --------------------------------------------------

  private roundMoney(amount: number): number {
    return Number(amount.toFixed(2));
  }
}
