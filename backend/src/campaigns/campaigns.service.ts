import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';

import { Campaign, CampaignRule, Coupon } from './campaign.entity';
import { CouponRedemption } from '../orders/coupon-redemption.entity';
import { CreateCampaignDto } from './dto/create-campaign.dto';

import { BranchProduct } from '../catalog/branch-product.entity';
import { Product } from '../catalog/product.entity';
import { ProductOptionGroup } from '../catalog/product-option-group.entity';
import { BranchOptionPrice } from '../catalog/branch-option-price.entity';
import { AuthService } from '../auth/auth.service';

interface EvaluationItem {
  productId: number;
  quantity: number;
  optionIds?: number[];
}

interface EvaluationContext {
  branchId: number;
  items: EvaluationItem[];
}

interface PricedItem {
  productId: number;
  quantity: number;
  categoryId: number;
  optionIds: number[];
  lineTotal: number;
}

interface PriceResult {
  items: PricedItem[];
  cartTotal: number;
}

@Injectable()
export class CampaignsService {
  constructor(
    @InjectRepository(Campaign)
    private readonly campaignRepo: Repository<Campaign>,

    @InjectRepository(CampaignRule)
    private readonly campaignRuleRepo: Repository<CampaignRule>,

    @InjectRepository(Coupon)
    private readonly couponRepo: Repository<Coupon>,

    @InjectRepository(CouponRedemption)
    private readonly couponRedemptionRepo: Repository<CouponRedemption>,

    @InjectRepository(BranchProduct)
    private readonly branchProductRepo: Repository<BranchProduct>,

    @InjectRepository(Product)
    private readonly productRepo: Repository<Product>,

    @InjectRepository(ProductOptionGroup)
    private readonly optionGroupRepo: Repository<ProductOptionGroup>,

    @InjectRepository(BranchOptionPrice)
    private readonly branchOptionPriceRepo: Repository<BranchOptionPrice>,

    private readonly dataSource: DataSource,
    private readonly authService: AuthService,
  ) {}

  async getActiveCampaigns(branchId?: number): Promise<Campaign[]> {
    const now = new Date();

    const query = this.campaignRepo
      .createQueryBuilder('campaign')
      .leftJoinAndSelect('campaign.rules', 'rule')
      .where('campaign.is_active = :isActive', { isActive: true })
      .andWhere('campaign.start_date <= :now', { now })
      .andWhere('campaign.end_date >= :now', { now });

    if (branchId) {
      query.andWhere(
        '(campaign.branch_id IS NULL OR campaign.branch_id = :branchId)',
        { branchId },
      );
    } else {
      query.andWhere('campaign.branch_id IS NULL');
    }

    return query
      .orderBy('campaign.priority', 'ASC')
      .addOrderBy('campaign.id', 'ASC')
      .getMany();
  }

  async createCampaign(dto: CreateCampaignDto): Promise<Campaign> {
    const ruleType = dto.rule_type.trim().toUpperCase();
    const ruleValue = dto.rule_value.trim();

    if (!ruleValue) {
      throw new BadRequestException('Kampanya kural değeri boş olamaz.');
    }

    const numericRuleTypes = [
      'DISCOUNT_PERCENT',
      'DISCOUNT_FIXED',
      'BONUS_POINTS',
    ];

    if (numericRuleTypes.includes(ruleType)) {
      const numericValue = Number(ruleValue);

      if (!Number.isFinite(numericValue) || numericValue <= 0) {
        throw new BadRequestException(
          'İndirim ve bonus kuralı pozitif bir sayı olmalıdır.',
        );
      }

      if (ruleType === 'DISCOUNT_PERCENT' && numericValue > 100) {
        throw new BadRequestException(
          'Yüzdelik indirim 100 değerinden büyük olamaz.',
        );
      }
    }

    if (
      ruleType === 'CATEGORY_IDS' ||
      ruleType === 'OPTION_IDS' ||
      ruleType === 'WEEKDAYS'
    ) {
      const values = ruleValue.split(',').map((value) => value.trim());

      if (values.some((value) => !/^\d+$/.test(value))) {
        throw new BadRequestException(
          `${ruleType} kuralı virgülle ayrılmış sayısal değerler içermelidir.`,
        );
      }

      if (
        ruleType === 'WEEKDAYS' &&
        values.some((value) => Number(value) < 1 || Number(value) > 7)
      ) {
        throw new BadRequestException(
          'Haftanın günleri 1 ile 7 arasında olmalıdır.',
        );
      }
    }

    if (ruleType === 'TIME_RANGE') {
      const validTimeRange =
        /^([01]\d|2[0-3]):[0-5]\d-([01]\d|2[0-3]):[0-5]\d$/;

      if (!validTimeRange.test(ruleValue)) {
        throw new BadRequestException(
          'Saat aralığı 09:00-11:00 biçiminde olmalıdır.',
        );
      }
    }

    const startDate = new Date(dto.start_date);
    const endDate = new Date(dto.end_date);

    if (
      Number.isNaN(startDate.getTime()) ||
      Number.isNaN(endDate.getTime()) ||
      endDate <= startDate
    ) {
      throw new BadRequestException('Kampanya tarih aralığı geçersiz.');
    }

    return this.dataSource.transaction(async (manager) => {
      const campaign = manager.create(Campaign, {
        title: dto.title,
        description: dto.description ?? null,
        campaign_type: dto.campaign_type,
        priority: dto.priority ?? 0,
        can_combine: dto.can_combine ?? false,
        min_cart_amount: dto.min_cart_amount ?? 0,
        start_date: startDate,
        end_date: endDate,
        is_active: dto.is_active ?? true,
        branch_id: dto.branch_id ?? null,
      });

      const savedCampaign = await manager.save(Campaign, campaign);

      const rule = manager.create(CampaignRule, {
        campaign_id: savedCampaign.id,
        rule_type: ruleType,
        rule_value: ruleValue,
      });

      await manager.save(CampaignRule, rule);

      const createdCampaign = await manager.findOne(Campaign, {
        where: { id: savedCampaign.id },
        relations: {
          rules: true,
        },
      });

      if (!createdCampaign) {
        throw new NotFoundException('Oluşturulan kampanya bulunamadı.');
      }

      return createdCampaign;
    });
  }

  private getIstanbulDateParts(date: Date): {
    weekday: number;
    minutes: number;
  } {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: 'Europe/Istanbul',
      weekday: 'short',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    }).formatToParts(date);

    const weekdayText = parts.find((part) => part.type === 'weekday')?.value;

    const hour = Number(parts.find((part) => part.type === 'hour')?.value ?? 0);

    const minute = Number(
      parts.find((part) => part.type === 'minute')?.value ?? 0,
    );

    const weekdayMap: Record<string, number> = {
      Mon: 1,
      Tue: 2,
      Wed: 3,
      Thu: 4,
      Fri: 5,
      Sat: 6,
      Sun: 7,
    };

    return {
      weekday: weekdayMap[weekdayText ?? ''] ?? 0,
      minutes: hour * 60 + minute,
    };
  }

  private getRule(
    campaign: Campaign,
    ruleType: string,
  ): CampaignRule | undefined {
    return campaign.rules?.find(
      (rule) => rule.rule_type.toUpperCase() === ruleType,
    );
  }

  private parseIds(value: string | undefined): number[] {
    if (!value) {
      return [];
    }

    return value
      .split(',')
      .map((part) => Number(part.trim()))
      .filter((value) => Number.isInteger(value) && value > 0);
  }

  private isCampaignTimeValid(campaign: Campaign, now: Date): boolean {
    const weekdayRule = this.getRule(campaign, 'WEEKDAYS');

    if (weekdayRule) {
      const { weekday } = this.getIstanbulDateParts(now);
      const allowedDays = this.parseIds(weekdayRule.rule_value);

      if (!allowedDays.includes(weekday)) {
        return false;
      }
    }

    const timeRule = this.getRule(campaign, 'TIME_RANGE');

    if (timeRule) {
      const match = timeRule.rule_value.match(
        /^([01]\d|2[0-3]):([0-5]\d)-([01]\d|2[0-3]):([0-5]\d)$/,
      );

      if (!match) {
        return false;
      }

      const startMinutes = Number(match[1]) * 60 + Number(match[2]);

      const endMinutes = Number(match[3]) * 60 + Number(match[4]);

      const { minutes } = this.getIstanbulDateParts(now);

      if (minutes < startMinutes || minutes >= endMinutes) {
        return false;
      }
    }

    return true;
  }

  private async calculateServerPrices(
    branchId: number,
    items: EvaluationItem[],
  ): Promise<PriceResult> {
    if (!Number.isInteger(branchId) || branchId <= 0) {
      throw new BadRequestException('Geçerli bir şube seçilmelidir.');
    }

    if (!items?.length) {
      throw new BadRequestException('Sepet boş olamaz.');
    }

    const pricedItems: PricedItem[] = [];
    let cartTotal = 0;

    for (const item of items) {
      if (
        !Number.isInteger(item.productId) ||
        item.productId <= 0 ||
        !Number.isInteger(item.quantity) ||
        item.quantity <= 0
      ) {
        throw new BadRequestException('Sepet ürün bilgileri geçersiz.');
      }

      const branchProduct = await this.branchProductRepo.findOne({
        where: {
          branch_id: branchId,
          product_id: item.productId,
        },
      });

      if (!branchProduct || !branchProduct.is_in_stock) {
        throw new BadRequestException(
          `Ürün stokta bulunmuyor. Ürün ID: ${item.productId}`,
        );
      }

      const product = await this.productRepo.findOne({
        where: {
          id: item.productId,
          is_active: true,
        },
      });

      if (!product) {
        throw new BadRequestException(
          `Ürün bulunamadı veya satışta değil. Ürün ID: ${item.productId}`,
        );
      }

      const optionIds = [...new Set(item.optionIds ?? [])];

      if (optionIds.length !== (item.optionIds ?? []).length) {
        throw new BadRequestException(
          'Aynı ürün seçeneği birden fazla seçilemez.',
        );
      }

      const groups = await this.optionGroupRepo.find({
        where: {
          product_id: item.productId,
        },
        relations: {
          options: true,
        },
      });

      const selectedOptions: {
        optionId: number;
        additionalPrice: number;
      }[] = [];

      for (const group of groups) {
        const groupOptionIds = group.options?.map((option) => option.id) ?? [];

        const selectedInGroup = optionIds.filter((id) =>
          groupOptionIds.includes(id),
        );

        if (
          selectedInGroup.length < group.min_selectable ||
          selectedInGroup.length > group.max_selectable
        ) {
          throw new BadRequestException(
            `${group.name} seçenekleri için seçim sayısı geçersiz.`,
          );
        }

        for (const optionId of selectedInGroup) {
          const option = group.options.find((entry) => entry.id === optionId);

          if (!option) {
            throw new BadRequestException('Ürün seçeneği bulunamadı.');
          }

          const branchOptionPrice = await this.branchOptionPriceRepo.findOne({
            where: {
              branch_id: branchId,
              option_id: optionId,
            },
          });

          selectedOptions.push({
            optionId,
            additionalPrice: Number(
              branchOptionPrice?.additional_price ??
                option.base_additional_price ??
                0,
            ),
          });
        }
      }

      const knownOptionIds = new Set(
        selectedOptions.map((option) => option.optionId),
      );

      if (optionIds.some((id) => !knownOptionIds.has(id))) {
        throw new BadRequestException('Seçilen seçenek bu ürüne ait değil.');
      }

      const unitPrice = Number(branchProduct.price);

      const optionsTotal = selectedOptions.reduce(
        (sum, option) => sum + option.additionalPrice,
        0,
      );

      const lineTotal = (unitPrice + optionsTotal) * item.quantity;

      pricedItems.push({
        productId: item.productId,
        quantity: item.quantity,
        categoryId: product.category_id,
        optionIds,
        lineTotal,
      });

      cartTotal += lineTotal;
    }

    return {
      items: pricedItems,
      cartTotal: this.roundMoney(cartTotal),
    };
  }

  private calculateCampaignDiscount(
    campaign: Campaign,
    items: PricedItem[],
    cartTotal: number,
  ): number {
    if (this.getRule(campaign, 'BONUS_POINTS')) {
      return 0;
    }

    const percentRule = this.getRule(campaign, 'DISCOUNT_PERCENT');

    const fixedRule = this.getRule(campaign, 'DISCOUNT_FIXED');

    if (!percentRule && !fixedRule) {
      return 0;
    }

    let eligibleTotal = cartTotal;

    const categoryRule = this.getRule(campaign, 'CATEGORY_IDS');

    const optionRule = this.getRule(campaign, 'OPTION_IDS');

    if (categoryRule) {
      const categoryIds = this.parseIds(categoryRule.rule_value);

      eligibleTotal = items
        .filter((item) => categoryIds.includes(item.categoryId))
        .reduce((sum, item) => sum + item.lineTotal, 0);
    } else if (optionRule) {
      const optionIds = this.parseIds(optionRule.rule_value);

      eligibleTotal = items
        .filter((item) => item.optionIds.some((id) => optionIds.includes(id)))
        .reduce((sum, item) => sum + item.lineTotal, 0);
    }

    if (eligibleTotal <= 0) {
      return 0;
    }

    if (percentRule) {
      const percent = Number(percentRule.rule_value);

      if (!Number.isFinite(percent) || percent <= 0 || percent > 100) {
        return 0;
      }

      return this.roundMoney((eligibleTotal * percent) / 100);
    }

    const fixedAmount = Number(fixedRule?.rule_value ?? 0);

    if (!Number.isFinite(fixedAmount) || fixedAmount <= 0) {
      return 0;
    }

    return this.roundMoney(Math.min(fixedAmount, eligibleTotal));
  }

  async evaluateCart(
    _cartTotal: number,
    couponCode?: string,
    _extraContext?: unknown,
    userId?: number,
    context?: EvaluationContext,
  ) {
    if (!context?.branchId || !context.items?.length) {
      throw new BadRequestException(
        'Kampanya değerlendirmesi için şube ve sepet ürünleri gereklidir.',
      );
    }

    const now = new Date();

    const pricing = await this.calculateServerPrices(
      context.branchId,
      context.items,
    );

    const serverCartTotal = pricing.cartTotal;

    const activeCampaigns = await this.getActiveCampaigns(context.branchId);

    let selectedCampaign: Campaign | null = null;
    let isCoupon = false;

    const normalizedCouponCode = couponCode?.trim().toUpperCase();

    if (normalizedCouponCode) {
      const coupon = await this.couponRepo.findOne({
        where: {
          coupon_code: normalizedCouponCode,
          is_active: true,
        },
        relations: {
          campaign: {
            rules: true,
          },
        },
      });

      if (!coupon) {
        throw new BadRequestException('Kupon kodu geçersiz veya pasif.');
      }

      if (coupon.used_count >= coupon.usage_limit) {
        throw new BadRequestException('Kupon kullanım limiti dolmuştur.');
      }

      if (!userId) {
        throw new BadRequestException(
          'Kupon kullanmak için kullanıcı girişi yapılmalıdır.',
        );
      }

      const existingRedemption = await this.couponRedemptionRepo.findOne({
        where: {
          coupon_id: coupon.id,
          user_id: userId,
        },
      });

      if (existingRedemption) {
        throw new BadRequestException('Bu kuponu daha önce kullanmışsınız.');
      }

      const couponCampaign = coupon.campaign;

      if (!couponCampaign) {
        throw new BadRequestException('Kupona bağlı kampanya bulunamadı.');
      }

      selectedCampaign =
        activeCampaigns.find((campaign) => campaign.id === couponCampaign.id) ??
        null;

      if (!selectedCampaign) {
        throw new BadRequestException(
          'Kupon kampanyası şu anda aktif değil veya bu şubede geçerli değil.',
        );
      }

      isCoupon = true;
    } else {
      // Kupon kampanyaları kod girilmeden otomatik uygulanmaz.
      const couponCampaigns = await this.couponRepo.find({
        select: {
          campaign_id: true,
        },
      });

      const couponCampaignIds = new Set(
        couponCampaigns.map((coupon) => coupon.campaign_id),
      );

      for (const campaign of activeCampaigns) {
        if (couponCampaignIds.has(campaign.id)) {
          continue;
        }

        if (this.getRule(campaign, 'BONUS_POINTS')) {
          continue;
        }

        if (serverCartTotal < Number(campaign.min_cart_amount ?? 0)) {
          continue;
        }

        if (!this.isCampaignTimeValid(campaign, now)) {
          continue;
        }

        const discount = this.calculateCampaignDiscount(
          campaign,
          pricing.items,
          serverCartTotal,
        );

        if (discount > 0) {
          selectedCampaign = campaign;
          break;
        }
      }
    }

    if (!selectedCampaign) {
      return {
        appliedCampaign: null,
        campaignId: null,
        strategyUsed: null,
        priority: null,
        canCombine: false,
        discountAmount: 0,
        cartTotal: serverCartTotal,
        finalAmount: serverCartTotal,
        isCoupon: false,
      };
    }

    if (serverCartTotal < Number(selectedCampaign.min_cart_amount ?? 0)) {
      throw new BadRequestException(
        `Bu kampanyadan yararlanmak için sepet tutarı en az ${Number(
          selectedCampaign.min_cart_amount,
        ).toFixed(2)} TL olmalıdır.`,
      );
    }

    if (!this.isCampaignTimeValid(selectedCampaign, now)) {
      throw new BadRequestException('Bu kampanya şu anda geçerli değildir.');
    }

    const discountAmount = this.calculateCampaignDiscount(
      selectedCampaign,
      pricing.items,
      serverCartTotal,
    );

    if (discountAmount <= 0) {
      throw new BadRequestException(
        'Sepetiniz bu kampanya koşullarını karşılamıyor.',
      );
    }

    const finalAmount = this.roundMoney(
      Math.max(0, serverCartTotal - discountAmount),
    );

    const discountRule =
      this.getRule(selectedCampaign, 'DISCOUNT_PERCENT') ??
      this.getRule(selectedCampaign, 'DISCOUNT_FIXED');

    return {
      appliedCampaign: selectedCampaign,
      campaignId: selectedCampaign.id,
      strategyUsed: discountRule?.rule_type ?? null,
      priority: selectedCampaign.priority,
      canCombine: selectedCampaign.can_combine,
      discountAmount,
      cartTotal: serverCartTotal,
      finalAmount,
      isCoupon,
    };
  }

  async removeCampaign(
    id: number,
    userId: number,
    password: string,
  ): Promise<void> {
    // Önce kampanyanın varlığını kontrol et.
    const campaign = await this.campaignRepo.findOne({
      where: { id },
    });

    if (!campaign) {
      throw new NotFoundException('Kampanya bulunamadı.');
    }

    // Yönetici şifresini doğrula.
    await this.authService.verifyPassword(userId, password);

    // Kampanya geçmiş siparişlerde kullanılmış mı?
    const orders = await this.dataSource.query(
      'SELECT id FROM "Orders" WHERE campaign_id = $1 LIMIT 1',
      [id],
    );

    if (orders.length > 0) {
      throw new BadRequestException(
        'Bu kampanya geçmiş siparişlerde kullanıldığı için silinemez.',
      );
    }

    // Kampanyaya ait kuponlar kullanılmış mı?
    const redemptions = await this.dataSource.query(
      `SELECT cr.id
     FROM "CouponRedemptions" cr
     INNER JOIN "Coupons" c ON c.id = cr.coupon_id
     WHERE c.campaign_id = $1
     LIMIT 1`,
      [id],
    );

    if (redemptions.length > 0) {
      throw new BadRequestException(
        'Bu kampanyaya ait kuponlar kullanıldığı için kampanya silinemez.',
      );
    }

    // Kullanılmamış kampanyayı ve bağlı kayıtlarını kalıcı sil.
    await this.dataSource.transaction(async (manager) => {
      await manager.getRepository(CampaignRule).delete({
        campaign_id: id,
      });

      await manager.getRepository(Coupon).delete({
        campaign_id: id,
      });

      await manager.getRepository(Campaign).delete(id);
    });
  }

  private roundMoney(value: number): number {
    return Math.round((value + Number.EPSILON) * 100) / 100;
  }
}
