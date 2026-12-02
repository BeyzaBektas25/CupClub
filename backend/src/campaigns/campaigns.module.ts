import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { CampaignsController } from './campaigns.controller';
import { CampaignsService } from './campaigns.service';

import { Campaign, CampaignRule, Coupon } from './campaign.entity';

import { CouponRedemption } from '../orders/coupon-redemption.entity';

import { BranchProduct } from '../catalog/branch-product.entity';
import { Product } from '../catalog/product.entity';
import { ProductOptionGroup } from '../catalog/product-option-group.entity';
import { BranchOptionPrice } from '../catalog/branch-option-price.entity';
import { AuthModule } from '../auth/auth.module';

@Module({
  imports: [
    AuthModule,
    TypeOrmModule.forFeature([
      Campaign,
      CampaignRule,
      Coupon,
      CouponRedemption,
      BranchProduct,
      Product,
      ProductOptionGroup,
      BranchOptionPrice,
    ]),
  ],
  controllers: [CampaignsController],
  providers: [CampaignsService],
  exports: [CampaignsService],
})
export class CampaignsModule {}
