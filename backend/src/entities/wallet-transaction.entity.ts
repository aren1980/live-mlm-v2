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
import { WalletTransactionType } from '../common/enums';
import { User } from './user.entity';

/** 钱包流水表：记录每一笔余额变动（入账/出账）及其变动后余额快照。 */
@Entity('wallet_transactions')
@Index('idx_wallet_transactions_user_id', ['userId'])
@Index('idx_wallet_transactions_type', ['type'])
@Index('idx_wallet_transactions_created_at', ['createdAt'])
export class WalletTransaction {
  @PrimaryGeneratedColumn({ type: 'bigint' })
  id: number;

  /** 所属用户。 */
  @Column({ name: 'user_id', type: 'bigint' })
  userId: number;

  /** 流水方向：credit（入账）/ debit（出账）。 */
  @Column({ type: 'varchar', length: 16 })
  type: WalletTransactionType;

  /** 变动金额（正数，方向由 type 表达）。 */
  @Column({
    type: 'numeric',
    precision: 12,
    scale: 2,
    transformer: moneyTransformer,
  })
  amount: string;

  /** 变动后余额快照。 */
  @Column({
    name: 'balance_after',
    type: 'numeric',
    precision: 12,
    scale: 2,
    transformer: moneyTransformer,
  })
  balanceAfter: string;

  /** 业务原因（如「佣金解冻入账」「提现申请扣款」）。 */
  @Column({ type: 'varchar', length: 255 })
  reason: string;

  /** 关联业务类型（如 commission / withdrawal）。 */
  @Column({ name: 'ref_type', type: 'varchar', length: 32, nullable: true })
  refType: string | null;

  /** 关联业务记录 ID。 */
  @Column({ name: 'ref_id', type: 'bigint', nullable: true })
  refId: number | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user: User;
}
