import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';

import { User } from './user.entity';

/** 管理后台操作日志。记录关键敏感操作（登录、账号管理、会员修改、配置、提现审核等）。 */
@Entity('audit_logs')
@Index('idx_audit_logs_admin_id', ['adminId'])
@Index('idx_audit_logs_action', ['action'])
@Index('idx_audit_logs_module', ['module'])
@Index('idx_audit_logs_created_at', ['createdAt'])
export class AuditLog {
  @PrimaryGeneratedColumn({ type: 'bigint' })
  id: number;

  /** 操作管理员（users 表 role=admin）。 */
  @Column({ name: 'admin_id', type: 'bigint' })
  adminId: number;

  /** 操作动作（见 AuditAction 常量）。 */
  @Column({ type: 'varchar', length: 64 })
  action: string;

  /** 所属模块（见 AuditModuleCode 常量）。 */
  @Column({ type: 'varchar', length: 64 })
  module: string;

  /** 操作说明（人类可读）。 */
  @Column({ type: 'varchar', length: 500, default: '' })
  description: string;

  /** 操作来源 IP（当前阶段可空，预留给请求级采集）。 */
  @Column({ type: 'varchar', length: 64, nullable: true })
  ip: string | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'admin_id' })
  admin?: User;
}
