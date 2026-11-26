import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';

import { Level } from '../common/enums';
import { User } from './user.entity';

/** 职级晋升记录。 */
@Entity('promotion_records')
@Index('idx_promotion_records_user_id', ['userId'])
export class PromotionRecord {
  @PrimaryGeneratedColumn({ type: 'bigint' })
  id: number;

  @Column({ name: 'user_id', type: 'bigint' })
  userId: number;

  /** 晋升前职级。 */
  @Column({ name: 'from_level', type: 'varchar', length: 8 })
  fromLevel: Level;

  /** 晋升后职级。 */
  @Column({ name: 'to_level', type: 'varchar', length: 8 })
  toLevel: Level;

  /** 触发原因。 */
  @Column({ type: 'varchar', length: 64, nullable: true })
  reason: string | null;

  /** 晋升时累计 PV。 */
  @Column({ name: 'pv_at_promotion', type: 'int', nullable: true })
  pvAtPromotion: number | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user: User;
}
