
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { BadRequestException } from '@nestjs/common';
import { DataSource } from 'typeorm';

import { CampaignsService } from './campaigns.service';
import { Campaign, Coupon } from './campaign.entity';
import { CouponRedemption } from '../orders/coupon-redemption.entity';

describe('CampaignsService', () => {
  let service: CampaignsService;

  const mockCampaignRepo = {
    find: jest.fn(),
  };

  const mockCouponRepo = {
    findOne: jest.fn(),
  };

  const mockCouponRedemptionRepo = {
    findOne: jest.fn(),
  };

  const mockDataSource = {};

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CampaignsService,
        {
          provide: getRepositoryToken(Campaign),
          useValue: mockCampaignRepo,
        },
        {
          provide: getRepositoryToken(Coupon),
          useValue: mockCouponRepo,
        },
        {
          provide: getRepositoryToken(CouponRedemption),
          useValue: mockCouponRedemptionRepo,
        },
        {
          provide: DataSource,
          useValue: mockDataSource,
        },
      ],
    }).compile();

    service = module.get<CampaignsService>(CampaignsService);

    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('200 TL üzeri sepette %20 indirim kampanyasını doğru hesaplamalı', async () => {
    mockCampaignRepo.find.mockResolvedValue([
      {
        id: 1,
        title: 'Hoşgeldin %20 İndirimi',
        priority: 10,
        can_combine: false,
        min_cart_amount: 200,
        rules: [
          {
            rule_type: 'DISCOUNT_PERCENT',
            rule_value: 20,
          },
        ],
      },
    ]);

    const result = await service.evaluateCart(250);

    expect(result.appliedCampaign).toBe('Hoşgeldin %20 İndirimi');
    expect(result.discountAmount).toBe(50);
    expect(result.finalAmount).toBe(200);
  });

  it('kullanım limiti dolmuş kupon kodunda BadRequestException fırlatmalı', async () => {
    mockCampaignRepo.find.mockResolvedValue([]);

    mockCouponRepo.findOne.mockResolvedValue({
      id: 1,
      coupon_code: 'DOLUKUPON',
      is_active: true,
      usage_limit: 5,
      used_count: 5,
    });

    await expect(
      service.evaluateCart(300, 'DOLUKUPON', undefined, 7),
    ).rejects.toThrow(BadRequestException);

    expect(mockCouponRedemptionRepo.findOne).not.toHaveBeenCalled();
  });

  it('aynı kullanıcı daha önce kullandığı kuponu tekrar uygulayamamalı', async () => {
    mockCampaignRepo.find.mockResolvedValue([]);

    mockCouponRepo.findOne.mockResolvedValue({
      id: 12,
      coupon_code: 'WELCOME20',
      is_active: true,
      usage_limit: 100,
      used_count: 10,
      campaign: {
        id: 2,
        title: 'Hoşgeldin İndirimi',
        min_cart_amount: 0,
        priority: 10,
        can_combine: false,
        rules: [
          {
            rule_type: 'DISCOUNT_PERCENT',
            rule_value: 20,
          },
        ],
      },
    });

    mockCouponRedemptionRepo.findOne.mockResolvedValue({
      id: 1,
      coupon_id: 12,
      user_id: 7,
      order_id: 39,
    });

    await expect(
      service.evaluateCart(300, 'WELCOME20', undefined, 7),
    ).rejects.toThrow('Bu kuponu daha önce kullandınız.');

    expect(mockCouponRedemptionRepo.findOne).toHaveBeenCalledWith({
      where: {
        coupon_id: 12,
        user_id: 7,
      },
    });
  });

  it('daha önce kullanılmamış kuponu uygulayabilmeli', async () => {
    mockCampaignRepo.find.mockResolvedValue([]);

    mockCouponRepo.findOne.mockResolvedValue({
      id: 13,
      coupon_code: 'WELCOME20',
      is_active: true,
      usage_limit: 100,
      used_count: 10,
      campaign: {
        id: 2,
        title: 'Hoşgeldin İndirimi',
        min_cart_amount: 0,
        priority: 10,
        can_combine: false,
        rules: [
          {
            rule_type: 'DISCOUNT_PERCENT',
            rule_value: 20,
          },
        ],
      },
    });

    mockCouponRedemptionRepo.findOne.mockResolvedValue(null);

    const result = await service.evaluateCart(
      300,
      'WELCOME20',
      undefined,
      7,
    );

    expect(result.appliedCampaign).toBe('Hoşgeldin İndirimi');
    expect(result.discountAmount).toBe(60);
    expect(result.finalAmount).toBe(240);
  });
});
