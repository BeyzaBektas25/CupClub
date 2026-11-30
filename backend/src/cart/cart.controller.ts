import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { CartService } from './cart.service';

@Controller('cart')
@UseGuards(JwtAuthGuard)
export class CartController {
  constructor(private readonly cartService: CartService) {}

  @Get()
  getCart(@Req() request: any) {
    return this.cartService.getCart(Number(request.user.id));
  }

  @Post('items')
  addItem(
    @Req() request: any,
    @Body()
    body: {
      branchId: number;
      productId: number;
      quantity?: number;
      optionIds?: number[];
      isReward?: boolean;
    },
  ) {
    return this.cartService.addItem(Number(request.user.id), body);
  }

  @Patch('items/:itemId')
  updateQuantity(
    @Req() request: any,
    @Param('itemId', ParseIntPipe) itemId: number,
    @Body() body: { quantity: number },
  ) {
    return this.cartService.updateQuantity(
      Number(request.user.id),
      itemId,
      Number(body.quantity),
    );
  }

  @Delete('items/:itemId')
  removeItem(
    @Req() request: any,
    @Param('itemId', ParseIntPipe) itemId: number,
  ) {
    return this.cartService.removeItem(
      Number(request.user.id),
      itemId,
    );
  }

  @Delete()
  clearCart(@Req() request: any) {
    return this.cartService.clearCart(Number(request.user.id));
  }
}