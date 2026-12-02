import {
  Controller,
  Get,
  Post,
  Delete,
  Param,
  ParseIntPipe,
  Body,
  Query,
  UseGuards,
  Req,
  BadRequestException,
} from '@nestjs/common';

import {
  ApiBearerAuth,
  ApiBody,
  ApiOperation,
  ApiProperty,
  ApiTags,
} from '@nestjs/swagger';

import {
  IsArray,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Min,
  ValidateNested,
} from 'class-validator';

import { Type } from 'class-transformer';
import { Request } from 'express';

import { CampaignsService } from './campaigns.service';
import { CreateCampaignDto } from './dto/create-campaign.dto';

import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';

interface AuthenticatedRequest extends Request {
  user: {
    id: number;
    role?: string;
  };
}

class EvaluateCampaignItemDto {
  @ApiProperty({
    example: 88,
    description: 'Ürün ID',
  })
  @IsInt()
  @Min(1)
  productId!: number;

  @ApiProperty({
    example: 1,
    description: 'Ürün adedi',
  })
  @IsInt()
  @Min(1)
  quantity!: number;

  @ApiProperty({
    example: [],
    type: [Number],
    required: false,
    description: 'Seçilen ürün seçeneklerinin ID listesi',
  })
  @IsOptional()
  @IsArray()
  @IsInt({ each: true })
  optionIds?: number[];
}

class EvaluateCampaignDto {
  @ApiProperty({
    example: 170,
    description: 'Sepetin indirim öncesi toplam tutarı',
  })
  @IsNumber({ allowNaN: false, allowInfinity: false })
  @Min(0)
  cartTotal!: number;

  @ApiProperty({
    example: '',
    required: false,
    description: 'Uygulanacak kupon kodu',
  })
  @IsOptional()
  @IsString()
  couponCode?: string;

  @ApiProperty({
    example: 1,
    description: 'Seçili şubenin ID değeri',
  })
  @IsInt()
  @Min(1)
  branchId!: number;

  @ApiProperty({
    type: [EvaluateCampaignItemDto],
    description: 'Sepetteki ürünler',
  })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => EvaluateCampaignItemDto)
  items!: EvaluateCampaignItemDto[];
}

@ApiTags('Campaigns')
@Controller('campaigns')
export class CampaignsController {
  constructor(private readonly campaignsService: CampaignsService) {}

  @Get()
  @ApiOperation({ summary: 'Aktif kampanyaları listele' })
  async getActiveCampaigns(@Query('branchId') branchId?: string) {
    let parsedBranchId: number | undefined;

    if (branchId !== undefined) {
      parsedBranchId = Number(branchId);

      if (!Number.isInteger(parsedBranchId) || parsedBranchId <= 0) {
        throw new BadRequestException('Geçersiz şube bilgisi.');
      }
    }

    return this.campaignsService.getActiveCampaigns(parsedBranchId);
  }

  @Post()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('CENTRAL_ADMIN')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Yeni kampanya oluştur' })
  async createCampaign(@Body() data: CreateCampaignDto) {
    return this.campaignsService.createCampaign(data);
  }

  @Delete(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('CENTRAL_ADMIN')
  @ApiBearerAuth()
  removeCampaign(
    @Param('id', ParseIntPipe) id: number,
    @Body('password') password: string,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.campaignsService.removeCampaign(id, req.user.id, password);
  }

  @Post('evaluate')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Sepet için uygun kampanyaları değerlendir',
  })
  @ApiBody({
    type: EvaluateCampaignDto,
  })
  async evaluateCart(
    @Body() body: EvaluateCampaignDto,
    @Req() request: AuthenticatedRequest,
  ) {
    if (!Number.isInteger(body.branchId) || body.branchId <= 0) {
      throw new BadRequestException('Geçerli bir şube seçilmelidir.');
    }

    if (!Array.isArray(body.items) || body.items.length === 0) {
      throw new BadRequestException('Sepet ürünleri gönderilmelidir.');
    }

    if (
      typeof body.cartTotal !== 'number' ||
      !Number.isFinite(body.cartTotal) ||
      body.cartTotal < 0
    ) {
      throw new BadRequestException('Geçersiz sepet tutarı.');
    }

    return this.campaignsService.evaluateCart(
      body.cartTotal,
      body.couponCode,
      undefined,
      request.user.id,
      {
        branchId: body.branchId,
        items: body.items,
      },
    );
  }
}
