import {
  Column,
  Entity,
  JoinColumn,
  OneToOne,
  PrimaryColumn,
} from 'typeorm';

import { moneyTransformer } from '../common/database/decimal.transformer';
import { User } from './user.entity';

/** 佣金钱包/余额：一人一钱包，user_id 为主键兼外键。 */
@Entity('wallets')
export class Wallet {
  @PrimaryColumn({ name: 'user_id', type: 'bigint' })
  userId: number;

  /** 可提现余额。 */
  @Column({
    type: 'numeric',
    precision: 12,
    scale: 2,
    default: '0.00',
    transformer: moneyTransformer,
  })
  balance: string;

  /** 提现/风控/冷静期冻结金额。 */
  @Column({
    name: 'frozen_balance',
    type: 'numeric',
    precision: 12,
    scale: 2,
    default: '0.00',
    transformer: moneyTransformer,
  })
  frozenBalance: string;

  /** 累计已赚佣金。 */
  @Column({
    name: 'total_earned',
    type: 'numeric',
    precision: 12,
    scale: 2,
    default: '0.00',
    transformer: moneyTransformer,
  })
  totalEarned: string;

  /** 累计已提现。 */
  @Column({
    name: 'total_withdrawn',
    type: 'numeric',
    precision: 12,
    scale: 2,
    default: '0.00',
    transformer: moneyTransformer,
  })
  totalWithdrawn: string;

  @OneToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user: User;
}
