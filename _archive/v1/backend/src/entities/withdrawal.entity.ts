import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';

import { moneyTransformer } from '../common/database/decimal.transformer';
import { WithdrawalMethod, WithdrawalStatus } from '../common/enums';
import { User } from './user.entity';

/** 提现记录。状态机：pending → approved → paid（可 rejected）。 */
@Entity('withdrawals')
@Index('idx_withdrawals_user_id', ['userId'])
@Index('idx_withdrawals_status', ['status'])
export class Withdrawal {
  @PrimaryGeneratedColumn({ type: 'bigint' })
  id: number;

  /** 申请人。 */
  @Column({ name: 'user_id', type: 'bigint' })
  userId: number;

  /** 提现金额。 */
  @Column({
    type: 'numeric',
    precision: 12,
    scale: 2,
    transformer: moneyTransformer,
  })
  amount: string;

  /** 扣减前余额快照。 */
  @Column({
    name: 'balance_before',
    type: 'numeric',
    precision: 12,
    scale: 2,
    nullable: true,
    transformer: moneyTransformer,
  })
  balanceBefore: string | null;

  /** 扣减后余额快照。 */
  @Column({
    name: 'balance_after',
    type: 'numeric',
    precision: 12,
    scale: 2,
    nullable: true,
    transformer: moneyTransformer,
  })
  balanceAfter: string | null;

  /** 提现方式：bank / wechat / alipay。 */
  @Column({ type: 'varchar', length: 16 })
  method: WithdrawalMethod;

  /** 收款账号（脱敏）。 */
  @Column({ name: 'account_info', type: 'varchar', length: 255, nullable: true })
  accountInfo: string | null;

  @Column({ type: 'varchar', length: 16, default: WithdrawalStatus.PENDING })
  status: WithdrawalStatus;

  /** 审核人（可空）。 */
  @Column({ name: 'reviewed_by', type: 'bigint', nullable: true })
  reviewedBy: number | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @Column({ name: 'reviewed_at', type: 'timestamptz', nullable: true })
  reviewedAt: Date | null;

  @ManyToOne(() => User, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'user_id' })
  user: User;
}
