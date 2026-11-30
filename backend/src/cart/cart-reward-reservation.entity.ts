
import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
} from 'typeorm';

@Entity('CartRewardReservations')
export class CartRewardReservation {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'int', nullable: true })
  cart_item_id: number | null;

  @Column({ type: 'int', nullable: true })
  order_id: number | null;

  @Column({ type: 'int', nullable: true })
  order_item_id: number | null;

  @Column({ type: 'int' })
  user_id: number;

  @Column({ type: 'int' })
  points_reserved: number;

  @Column({ type: 'varchar', length: 20, default: 'RESERVED' })
  status: string;

  @CreateDateColumn({ type: 'timestamp' })
  created_at: Date;

  @UpdateDateColumn({ type: 'timestamp' })
  updated_at: Date;
}
