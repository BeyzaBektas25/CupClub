
import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  OneToMany,
  JoinColumn,
} from 'typeorm';
import { Cart } from './cart.entity';
import { Product } from '../catalog/product.entity';
import { CartItemOption } from './cart-item-option.entity';

@Entity('CartItems')
export class CartItem {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'int', nullable: true })
  cart_id: number | null;

  @ManyToOne(() => Cart, (cart) => cart.items, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'cart_id' })
  cart: Cart;

  @Column({ type: 'int', nullable: true })
  product_id: number | null;

  @ManyToOne(() => Product)
  @JoinColumn({ name: 'product_id' })
  product: Product;

  @Column({ type: 'int', default: 1 })
  quantity: number;

  @Column({ type: 'boolean', default: false })
  is_reward: boolean;

  @Column({ type: 'int', default: 0 })
  points_cost: number;

  @OneToMany(
  () => CartItemOption,
  (option: CartItemOption) => option.cartItem,
  {
    cascade: false,
  },
)
options: CartItemOption[];
}
