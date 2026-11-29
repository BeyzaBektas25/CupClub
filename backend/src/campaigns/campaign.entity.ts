
import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  OneToMany,
  JoinColumn,
} from 'typeorm';

@Entity('Campaigns')
export class Campaign {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ length: 150 })
  title: string;

  @Column({ type: 'text', nullable: true })
  description: string | null;

  @Column({ length: 50 })
  campaign_type: string;

  @Column({ type: 'int', default: 0 })
  priority: number;

  @Column({ default: false })
  can_combine: boolean;

  @Column({
    type: 'decimal',
    precision: 10,
    scale: 2,
    default: 0,
  })
  min_cart_amount: number;

  @Column({ type: 'timestamp' })
  start_date: Date;

  @Column({ type: 'timestamp' })
  end_date: Date;

  @Column({ default: true })
  is_active: boolean;

  @Column({ type: 'int', nullable: true })
  branch_id: number | null;

  @OneToMany(() => CampaignRule, (rule) => rule.campaign)
  rules: CampaignRule[];

  @OneToMany(() => Coupon, (coupon) => coupon.campaign)
  coupons: Coupon[];
}

@Entity('CampaignRules')
export class CampaignRule {
  @PrimaryGeneratedColumn()
  id: number;

  @Column()
  campaign_id: number;

  @ManyToOne(() => Campaign, (campaign) => campaign.rules)
  @JoinColumn({ name: 'campaign_id' })
  campaign: Campaign;

  @Column({ length: 50 })
  rule_type: string;

  @Column({ length: 255 })
  rule_value: string;
}

@Entity('Coupons')
export class Coupon {
  @PrimaryGeneratedColumn()
  id: number;

  @Column()
  campaign_id: number;

  @ManyToOne(() => Campaign, (campaign) => campaign.coupons)
  @JoinColumn({ name: 'campaign_id' })
  campaign: Campaign;

  @Column({ length: 50, unique: true })
  coupon_code: string;

  @Column({ type: 'int', default: 100 })
  usage_limit: number;

  @Column({ type: 'int', default: 0 })
  used_count: number;

  @Column({ default: true })
  is_active: boolean;
}
