import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  Unique,
} from 'typeorm';

import { SettlementStatus } from '../common/enums';
import { Order } from './order.entity';

/** 结算任务（幂等凭证）：每单仅结算一次。 */
@Entity('settlement_tasks')
@Unique('uq_settlement_tasks_order_id', ['orderId'])
export class SettlementTask {
  @PrimaryGeneratedColumn({ type: 'bigint' })
  id: number;

  /** 来源订单（唯一）。 */
  @Column({ name: 'order_id', type: 'bigint' })
  orderId: number;

  /** 状态：pending / running / done / failed。 */
  @Column({ type: 'varchar', length: 16, default: SettlementStatus.PENDING })
  status: SettlementStatus;

  /** 结算快照。 */
  @Column({ type: 'jsonb', nullable: true })
  payload: Record<string, unknown> | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @Column({ name: 'finished_at', type: 'timestamptz', nullable: true })
  finishedAt: Date | null;

  @ManyToOne(() => Order, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'order_id' })
  order: Order;
}
