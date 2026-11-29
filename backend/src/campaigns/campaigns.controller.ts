import { Controller, Get, Post, Body, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBody, ApiBearerAuth } from '@nestjs/swagger';
import { CampaignsService } from './campaigns.service';
import { CreateCampaignDto } from './dto/create-campaign.dto';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';

@ApiTags('Campaigns (Kampanya ve Kupon Motoru)')
@Controller('campaigns')
export class CampaignsController {
  constructor(private readonly campaignsService: CampaignsService) {}

  @Get()
  @ApiOperation({
    summary: 'Aktif kampanyaları öncelik sırasına göre listeler',
  })
  getActiveCampaigns() {
    return this.campaignsService.getActiveCampaigns();
  }

  @Post()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('CENTRAL_ADMIN')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Yeni kampanya oluşturur' })
  createCampaign(@Body() data: CreateCampaignDto) {
    return this.campaignsService.createCampaign(data);
  }

  @Post('evaluate')
  @ApiOperation({
    summary:
      'Sepet tutarına göre çakışma kurallarını işletip indirimi hesaplar',
  })
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        cartTotal: { type: 'number', example: 250 },
        couponCode: { type: 'string', example: 'WELCOME20' },
      },
    },
  })
  evaluateCart(@Body() body: { cartTotal: number; couponCode?: string }) {
    return this.campaignsService.evaluateCart(body.cartTotal, body.couponCode);
  }
}
