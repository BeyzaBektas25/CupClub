import {
  Controller,
  Post,
  Get,
  Patch,
  Body,
  Param,
  ParseIntPipe,
  UseGuards,
  Req,
} from '@nestjs/common';

import { ApiTags, ApiOperation, ApiBody, ApiBearerAuth } from '@nestjs/swagger';

import { OrdersService } from './orders.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { BranchAccessGuard } from '../auth/branch-access.guard';

@ApiTags('Orders (Sipariş Yönetimi)')
@Controller()
export class OrdersController {
  constructor(private readonly ordersService: OrdersService) {}

  // Müşteri sipariş oluşturmadan kuponu doğrular.
  @Post('orders/validate-coupon')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Sepetteki kupon kodunu sipariş oluşturmadan doğrular',
  })
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        branchId: { type: 'number', example: 1 },
        couponCode: { type: 'string', example: 'WELCOME20' },
        items: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              productId: { type: 'number', example: 1 },
              quantity: { type: 'number', example: 2 },
              optionIds: {
                type: 'array',
                items: { type: 'number' },
              },
            },
            required: ['productId', 'quantity'],
          },
        },
      },
      required: ['branchId', 'couponCode', 'items'],
    },
  })
  validateCoupon(
    @Req() request: any,
    @Body()
    body: {
      branchId: number;
      couponCode: string;
      items: {
        productId: number;
        quantity: number;
        optionIds?: number[];
      }[];
    },
  ) {
    return this.ordersService.validateCoupon({
      userId: request.user.id,
      branchId: body.branchId,
      couponCode: body.couponCode,
      items: body.items,
    });
  }

  // Müşteri sipariş oluşturur.
  @Post('orders')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Giriş yapmış müşterinin sepetinden sipariş oluşturur',
  })
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        branchId: { type: 'number', example: 1 },
        couponCode: { type: 'string', example: 'WELCOME20' },
        items: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              productId: { type: 'number', example: 1 },
              quantity: { type: 'number', example: 2 },
              optionIds: {
                type: 'array',
                items: { type: 'number' },
                example: [1, 3],
              },
            },
            required: ['productId', 'quantity'],
          },
        },
      },
      required: ['branchId', 'items'],
    },
  })
  createOrder(
    @Req() request: any,
    @Body()
    body: {
      branchId: number;
      couponCode?: string;
      items: {
        productId: number;
        quantity: number;
        optionIds?: number[];
      }[];
    },
  ) {
    return this.ordersService.createOrder({
      userId: request.user.id,
      branchId: body.branchId,
      couponCode: body.couponCode,
      items: body.items,
    });
  }

  // Müşteri yalnızca kendi siparişlerini görebilir.
  @Get('orders/my')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Giriş yapmış müşterinin sipariş geçmişini listeler',
  })
  getMyOrders(@Req() request: any) {
    return this.ordersService.getMyOrders(request.user.id);
  }

  // Müşteri kendi siparişini teslim edilmeden önce iptal edebilir.
  @Patch('orders/:orderId/cancel')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Müşteri kendi siparişini iptal eder',
  })
  cancelOrder(
    @Req() request: any,
    @Param('orderId', ParseIntPipe) orderId: number,
  ) {
    return this.ordersService.cancelOrder(orderId, request.user.id);
  }

  // Şube personeli kendi şubesinin siparişlerini listeler.
  @Get('branches/:branchId/orders')
  @UseGuards(JwtAuthGuard, BranchAccessGuard)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Yetkili şubenin siparişlerini listeler',
  })
  getBranchOrders(@Param('branchId', ParseIntPipe) branchId: number) {
    return this.ordersService.getBranchOrders(branchId);
  }

  // Şube personeli sipariş durumunu günceller.
  @Patch('orders/:orderId/status')
  @UseGuards(JwtAuthGuard, BranchAccessGuard)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Sipariş durumunu günceller',
  })
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        branchId: { type: 'number', example: 1 },
        status: { type: 'string', example: 'Preparing' },
      },
    },
  })
  updateStatus(
    @Param('orderId', ParseIntPipe) orderId: number,
    @Body() body: { branchId: number; status: string },
    @Req() request: any,
  ) {
    return this.ordersService.updateStatus(
      orderId,
      body.status,
      request.user,
    );
  }
}
