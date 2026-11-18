import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  Unique,
  UpdateDateColumn,
} from 'typeorm';

import { Level, UserRole, UserStatus } from '../common/enums';

/** 用户/会员表。推荐关系通过 referrer_id 邻接表维护，深度判定走 referral_paths 闭包表。 */
@Entity('users')
@Unique('uq_users_username', ['username'])
@Unique('uq_users_phone', ['phone'])
@Unique('uq_users_email', ['email'])
@Unique('uq_users_referral_code', ['referralCode'])
@Index('idx_users_referrer_id', ['referrerId'])
export class User {
  @PrimaryGeneratedColumn({ type: 'bigint' })
  id: number;

  /** 登录名。 */
  @Column({ type: 'varchar', length: 64 })
  username: string;

  /** 手机号（可空，唯一）。 */
  @Column({ type: 'varchar', length: 20, nullable: true })
  phone: string | null;

  /** 邮箱（可空，唯一）。 */
  @Column({ type: 'varchar', length: 128, nullable: true })
  email: string | null;

  /** bcrypt 哈希后的密码。 */
  @Column({ name: 'password_hash', type: 'varchar', length: 255 })
  passwordHash: string;

  /** 角色：member / distributor / admin。 */
  @Column({ type: 'varchar', length: 16, default: UserRole.MEMBER })
  role: UserRole;

  /** 个人邀请码（唯一）。 */
  @Column({ name: 'referral_code', type: 'varchar', length: 16 })
  referralCode: string;

  /** 直接推荐人 ID（邻接表，自引用，可空）。 */
  @Column({ name: 'referrer_id', type: 'bigint', nullable: true })
  referrerId: number | null;

  /** 职级 V1~V5。 */
  @Column({ type: 'varchar', length: 8, default: Level.V1 })
  level: Level;

  /** 累计有效 PV（仅考核，不可提现）。 */
  @Column({ name: 'pv_total', type: 'int', default: 0 })
  pvTotal: number;

  /** 状态：active / frozen / blacklisted。 */
  @Column({ type: 'varchar', length: 16, default: UserStatus.ACTIVE })
  status: UserStatus;

  /** 管理员备注（可空，后台会员管理手动填写）。 */
  @Column({ type: 'varchar', length: 500, nullable: true })
  remark: string | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;

  /** 直接推荐人（自引用）。 */
  @ManyToOne(() => User, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'referrer_id' })
  referrer?: User | null;
}
