
import { Injectable, BadRequestException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import {
  Repository,
  LessThanOrEqual,
  MoreThanOrEqual,
  DataSource,
} from 'typeorm';
import { Campaign, CampaignRule, Coupon } from './campaign.entity';
import {
  CampaignStrategyFactory,
  CampaignContext,
} from './campaign.strategies';
import { CreateCampaignDto } from './dto/create-campaign.dto';

@Injectable()
export class CampaignsService {
  constructor(
    @InjectRepository(Campaign) private campaignRepo: Repository<Campaign>,
    @InjectRepository(Coupon) private couponRepo: Repository<Coupon>,
    private dataSource: DataSource,
  ) {}

  getActiveCampaigns() {
    const now = new Date();
    return this.campaignRepo.find({
      where: {
        is_active: true,
        start_date: LessThanOrEqual(now),
        end_date: MoreThanOrEqual(now),
      },
      relations: { rules: true },
      order: { priority: 'DESC' },
    });
  }

  async createCampaign(data: CreateCampaignDto) {
    if (new Date(data.end_date) <= new Date(data.start_date)) {
      throw new BadRequestException(
        'Kampanya bitiş tarihi başlangıç tarihinden sonra olmalıdır.',
      );
    }

    const campaignType = data.campaign_type.toUpperCase();
    const ruleType = data.rule_type.toUpperCase();
    const ruleValue = Number(data.rule_value);

    if (!Number.isFinite(ruleValue) || ruleValue <= 0) {
      throw new BadRequestException('Geçerli bir indirim değeri girin.');
    }

    if (ruleType === 'DISCOUNT_PERCENT' && ruleValue > 100) {
      throw new BadRequestException('Yüzdelik indirim 100 değerini aşamaz.');
    }

    return this.dataSource.transaction(async (manager) => {
      const campaignRepo = manager.getRepository(Campaign);
      const ruleRepo = manager.getRepository(CampaignRule);

      const campaign = campaignRepo.create({
        title: data.title,
        description: data.description,
        campaign_type: campaignType,
        priority: data.priority ?? 0,
        can_combine: data.can_combine ?? false,
        min_cart_amount: data.min_cart_amount ?? 0,
        start_date: new Date(data.start_date),
        end_date: new Date(data.end_date),
        is_active: data.is_active ?? true,
      });

      const savedCampaign = await campaignRepo.save(campaign);

      const rule = ruleRepo.create({
        campaign_id: savedCampaign.id,
        rule_type: ruleType,
        rule_value: data.rule_value,
      });

      await ruleRepo.save(rule);

      return campaignRepo.findOne({
        where: { id: savedCampaign.id },
        relations: { rules: true },
      });
    });
  }

  async evaluateCart(
    cartTotal: number,
    couponCode?: string,
    extraContext?: Omit<CampaignContext, 'cartTotal'>,
  ) {
    const activeCampaigns = await this.getActiveCampaigns();
    let selectedCampaign: Campaign | null = null;

    if (couponCode) {
      const coupon = await this.couponRepo.findOne({
        where: { coupon_code: couponCode, is_active: true },
        relations: { campaign: { rules: true } },
      });

      if (!coupon || coupon.used_count >= coupon.usage_limit) {
        throw new BadRequestException(
          'Geçersiz veya kullanım limiti dolmuş kupon kodu.',
        );
      }

      selectedCampaign = coupon.campaign;
    } else {
      selectedCampaign =
        activeCampaigns.find(
          (c) => Number(cartTotal) >= Number(c.min_cart_amount),
        ) || null;
    }

    if (
      !selectedCampaign ||
      Number(cartTotal) < Number(selectedCampaign.min_cart_amount)
    ) {
      return {
        appliedCampaign: null,
        discountAmount: 0,
        finalAmount: cartTotal,
      };
    }

    const rule = selectedCampaign.rules?.[0];
    const strategy = CampaignStrategyFactory.getStrategy(rule?.rule_type);

    const discountAmount = strategy
      ? strategy.calculateDiscount(Number(rule.rule_value), {
          cartTotal,
          ...extraContext,
        })
      : 0;

    const finalAmount = Math.max(0, cartTotal - discountAmount);

    return {
      appliedCampaign: selectedCampaign.title,
      strategyUsed: rule?.rule_type ?? 'NONE',
      priority: selectedCampaign.priority,
      canCombine: selectedCampaign.can_combine,
      discountAmount,
      finalAmount,
    };
  }
}
