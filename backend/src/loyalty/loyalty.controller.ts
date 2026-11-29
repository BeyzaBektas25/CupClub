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
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBody, ApiBearerAuth } from '@nestjs/swagger';
import { LoyaltyService } from './loyalty.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';

type AuthUser = { id: number; roles: string[] };

@ApiTags('Loyalty (Sadakat ve QR Ödül Sistemi)')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('loyalty')
export class LoyaltyController {
  constructor(private readonly loyaltyService: LoyaltyService) {}

  // Kullanıcı yalnızca kendi hesabına erişebilir; merkez yönetici hepsine erişebilir.
  private assertOwnerOrAdmin(user: AuthUser, userId: number) {
    const isAdmin = user.roles?.includes('CENTRAL_ADMIN');
    if (user.id !== userId && !isAdmin) {
      throw new ForbiddenException(
        'Yalnızca kendi sadakat hesabınıza erişebilirsiniz.',
      );
    }
  }

  // Kullanıcının verilen rollerden en az birine sahip olmasını zorunlu kılar.
  private assertRole(user: AuthUser, ...allowedRoles: string[]) {
    const hasRole = allowedRoles.some((role) => user.roles?.includes(role));
    if (!hasRole) {
      throw new ForbiddenException(
        'Bu işlem için yeterli yetkiniz bulunmuyor.',
      );
    }
  }

  @Get(':userId')
  @ApiOperation({
    summary: 'Müşterinin puan, damga bakiyesini ve hareket geçmişini getirir',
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
    summary:
      'Sipariş tutarına göre puan ve damga ekler (yalnızca merkez yönetici)',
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
    @Body() body: { userId: number; orderId: number; orderAmount: number },
    @Req() request: any,
  ) {
    this.assertRole(request.user, 'CENTRAL_ADMIN');
    return this.loyaltyService.earnFromOrder(
      body.userId,
      body.orderId,
      body.orderAmount,
    );
  }

  @Post('reverse')
  @ApiOperation({
    summary:
      'İptal edilen siparişin puanını ters hareketle geri alır (yalnızca merkez yönetici)',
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
    return this.loyaltyService.reverseOrder(body.userId, body.orderId);
  }

  @Post('qr/generate/:userId')
  @ApiOperation({
    summary: 'Müşteri için seçilen ödüle ait tek kullanımlık QR kodu üretir',
  })
  generateQR(
    @Param('userId', ParseIntPipe) userId: number,
    @Body('rewardType') rewardType: string,
    @Req() request: any,
  ) {
    this.assertOwnerOrAdmin(request.user, userId);
    return this.loyaltyService.generateRewardQR(userId, rewardType);
  }
  @Post('qr/consume')
  @ApiOperation({
    summary: 'Şube personelinin QR kodu okutup tüketmesini sağlar',
  })
  @ApiBody({
    schema: {
      type: 'object',
      properties: { qrToken: { type: 'string', example: 'QR-1-170000000' } },
    },
  })
  consumeQR(@Body('qrToken') qrToken: string, @Req() request: any) {
    this.assertRole(request.user, 'BRANCH_STAFF', 'CENTRAL_ADMIN');
    return this.loyaltyService.consumeRewardQR(qrToken);
  }
}
