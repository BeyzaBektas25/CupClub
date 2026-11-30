import {
  Entity,
  PrimaryColumn,
  ManyToOne,
  JoinColumn,
} from 'typeorm';

import { CartItem } from './cart-item.entity';
import { ProductOption } from '../catalog/product-option.entity';

@Entity('CartItemOptions')
export class CartItemOption {
  @PrimaryColumn({ type: 'int' })
  cart_item_id: number;

  @PrimaryColumn({ type: 'int' })
  option_id: number;

  @ManyToOne(
    () => CartItem,
    (item: CartItem) => item.options,
    {
      onDelete: 'CASCADE',
    },
  )
  @JoinColumn({ name: 'cart_item_id' })
  cartItem: CartItem;

  @ManyToOne(() => ProductOption)
  @JoinColumn({ name: 'option_id' })
  option: ProductOption;
}