import {
  Column,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  Unique,
} from 'typeorm';

import { moneyTransformer, rateTransformer } from '../common/database/decimal.transformer';
import { CommissionStatus, CommissionType } from '../common/enums';
import { Order } from './order.entity';
import { User } from './user.entity';

/** 佣金记录表。unique(order_id, beneficiary_id, type) 为幂等关键约束。 */
@Entity('commissions')
@Unique('uq_commissions_order_beneficiary_type', ['orderId', 'beneficiaryId', 'type'])
@Index('idx_commissions_beneficiary_id', ['beneficiaryId'])
@Index('idx_commissions_status', ['status'])
export class Commission {
  @PrimaryGeneratedColumn({ type: 'bigint' })
  id: number;

  /** 来源订单。 */
  @Column({ name: 'order_id', type: 'bigint' })
  orderId: number;

  /** 佣金受益人。 */
  @Column({ name: 'beneficiary_id', type: 'bigint' })
  beneficiaryId: number;

  /** 产生业绩的下单人。 */
  @Column({ name: 'payer_id', type: 'bigint' })
  payerId: number;

  /** 佣金类型：retail / direct / indirect / differential / pairing / management。 */
  @Column({ type: 'varchar', length: 16 })
  type: CommissionType;

  /** 佣金金额（实际销售额 × 比例）。 */
  @Column({
    type: 'numeric',
    precision: 12,
    scale: 2,
    transformer: moneyTransformer,
  })
  amount: string;

  /** 使用的比例。 */
  @Column({
    type: 'numeric',
    precision: 5,
    scale: 4,
    default: '0.0000',
    transformer: rateTransformer,
  })
  rate: string;

  /** 关联 PV。 */
  @Column({ type: 'int', default: 0 })
  pv: number;

  /** 结算层级（1/2）。 */
  @Column({ type: 'smallint', default: 0 })
  level: number;

  /** 状态：pending → frozen（冷静期）→ settled → withdrawn。 */
  @Column({ type: 'varchar', length: 16, default: CommissionStatus.PENDING })
  status: CommissionStatus;

  @Column({ name: 'settled_at', type: 'timestamptz', nullable: true })
  settledAt: Date | null;

  @ManyToOne(() => Order, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'order_id' })
  order: Order;

  @ManyToOne(() => User, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'beneficiary_id' })
  beneficiary: User;

  @ManyToOne(() => User, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'payer_id' })
  payer: User;
}
