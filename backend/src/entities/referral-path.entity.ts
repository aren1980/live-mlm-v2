import {
  Column,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  Unique,
} from 'typeorm';

import { User } from './user.entity';

/**
 * 层级闭包表：预存祖先-后代链，用于快速「找上级 / 判深度 / 超二级阻断」。
 * depth=1 表示直接推荐，depth=2 表示二级推荐，depth>2 保留关系但不再参与佣金。
 */
@Entity('referral_paths')
@Unique('uq_referral_paths_ancestor_descendant', ['ancestorId', 'descendantId'])
@Index('idx_referral_paths_ancestor_id', ['ancestorId'])
@Index('idx_referral_paths_descendant_id', ['descendantId'])
export class ReferralPath {
  @PrimaryGeneratedColumn({ type: 'bigint' })
  id: number;

  /** 祖先（推荐链上游）。 */
  @Column({ name: 'ancestor_id', type: 'bigint' })
  ancestorId: number;

  /** 后代（推荐链下游）。 */
  @Column({ name: 'descendant_id', type: 'bigint' })
  descendantId: number;

  /** 层级深度，1=直接推荐。 */
  @Column({ type: 'smallint' })
  depth: number;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'ancestor_id' })
  ancestor: User;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'descendant_id' })
  descendant: User;
}
