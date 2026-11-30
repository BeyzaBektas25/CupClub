
import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  ParseIntPipe,
  UseGuards,
  Req,
  ForbiddenException,
  BadRequestException,
} from '@nestjs/common';

import {
  ApiTags,
  ApiOperation,
  ApiBody,
  ApiBearerAuth,
} from '@nestjs/swagger';

import { LoyaltyService } from './loyalty.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';

type AuthUser = {
  id: number;
  roles: string[];
};

@ApiTags('Loyalty (Sadakat ve QR Ödül Sistemi)')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('loyalty')
export class LoyaltyController {
  constructor(private readonly loyaltyService: LoyaltyService) {}

  private assertOwnerOrAdmin(user: AuthUser, userId: number) {
    const isAdmin = user.roles?.includes('CENTRAL_ADMIN');

    if (user.id !== userId && !isAdmin) {
      throw new ForbiddenException(
        'Yalnızca kendi sadakat hesabınıza erişebilirsiniz.',
      );
    }
  }

  private assertRole(user: AuthUser, ...allowedRoles: string[]) {
    const hasRole = allowedRoles.some((role) =>
      user.roles?.includes(role),
    );

    if (!hasRole) {
      throw new ForbiddenException(
        'Bu işlem için yeterli yetkiniz bulunmuyor.',
      );
    }
  }

  @Get(':userId')
  @ApiOperation({
    summary: 'Müşterinin puan, damga bakiyesini ve hareket geçmişini getirir.',
  })
  getAccount(
    @Param('userId', ParseIntPipe) userId: number,
    @Req() request: any,
  ) {
    this.assertOwnerOrAdmin(request.user, userId);

    return this.loyaltyService.getOrCreateAccount(userId);
  }

  @Post('earn')
  @ApiOperation({
    summary: 'Sipariş tutarına göre puan ve damga ekler.',
  })
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        userId: { type: 'number', example: 1 },
        orderId: { type: 'number', example: 1 },
        orderAmount: { type: 'number', example: 220 },
      },
    },
  })
  earn(
    @Body()
    body: {
      userId: number;
      orderId: number;
      orderAmount: number;
    },
    @Req() request: any,
  ) {
    this.assertRole(request.user, 'CENTRAL_ADMIN');

    if (
      !Number.isInteger(body.userId) ||
      !Number.isInteger(body.orderId) ||
      !Number.isFinite(body.orderAmount) ||
      body.orderAmount < 0
    ) {
      throw new BadRequestException('Geçersiz sipariş veya kullanıcı bilgisi.');
    }

    return this.loyaltyService.earnFromOrder(
      body.userId,
      body.orderId,
      body.orderAmount,
    );
  }

  @Post('reverse')
  @ApiOperation({
    summary: 'İptal edilen siparişin kazanımlarını geri alır.',
  })
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        userId: { type: 'number', example: 1 },
        orderId: { type: 'number', example: 1 },
      },
    },
  })
  reverse(
    @Body() body: { userId: number; orderId: number },
    @Req() request: any,
  ) {
    this.assertRole(request.user, 'CENTRAL_ADMIN');

    return this.loyaltyService.reverseOrder(
      body.userId,
      body.orderId,
    );
  }

  @Post('qr/generate/:userId')
  @ApiOperation({
    summary: '10 damga karşılığında ücretsiz Türk kahvesi QR kodu üretir.',
  })
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        rewardType: {
          type: 'string',
          example: 'TURKISH_COFFEE',
        },
      },
      required: ['rewardType'],
    },
  })
  generateQR(
    @Param('userId', ParseIntPipe) userId: number,
    @Body('rewardType') rewardType: string,
    @Req() request: any,
  ) {
    this.assertOwnerOrAdmin(request.user, userId);

    return this.loyaltyService.generateRewardQR(
      userId,
      rewardType,
    );
  }

  @Post('qr/consume')
  @ApiOperation({
    summary: 'Şube personeli QR kodunu doğrular ve ödülü kullanır.',
  })
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        qrToken: {
          type: 'string',
          example: 'CC-REWARD-1-123456-ABC123',
        },
      },
      required: ['qrToken'],
    },
  })
  consumeQR(
    @Body('qrToken') qrToken: string,
    @Req() request: any,
  ) {
    this.assertRole(
      request.user,
      'BRANCH_STAFF',
      'CENTRAL_ADMIN',
    );

    return this.loyaltyService.consumeRewardQR(qrToken);
  }
}
