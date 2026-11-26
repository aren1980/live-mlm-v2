import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

import { TicketPriority, TicketStatus } from '../common/enums';
import { User } from './user.entity';

/** 客服工单。状态机：open → processing → closed。 */
@Entity('tickets')
@Index('idx_tickets_user_id', ['userId'])
@Index('idx_tickets_status', ['status'])
export class Ticket {
  @PrimaryGeneratedColumn({ type: 'bigint' })
  id: number;

  /** 提交工单的会员。 */
  @Column({ name: 'user_id', type: 'bigint' })
  userId: number;

  /** 工单主题。 */
  @Column({ type: 'varchar', length: 255 })
  subject: string;

  /** 工单内容（首条描述）。 */
  @Column({ type: 'text' })
  content: string;

  /** 状态：open / processing / closed。 */
  @Column({ type: 'varchar', length: 16, default: TicketStatus.OPEN })
  status: TicketStatus;

  /** 优先级：low / medium / high。 */
  @Column({ type: 'varchar', length: 16, default: TicketPriority.MEDIUM })
  priority: TicketPriority;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;

  /** 关闭时间（可空）。 */
  @Column({ name: 'closed_at', type: 'timestamptz', nullable: true })
  closedAt: Date | null;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user?: User;
}
