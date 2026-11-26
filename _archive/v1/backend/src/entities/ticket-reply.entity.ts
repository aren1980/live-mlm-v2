import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';

import { UserRole } from '../common/enums';
import { Ticket } from './ticket.entity';
import { User } from './user.entity';

/** 工单回复。replierRole 区分会员与管理员回复。 */
@Entity('ticket_replies')
@Index('idx_ticket_replies_ticket_id', ['ticketId'])
export class TicketReply {
  @PrimaryGeneratedColumn({ type: 'bigint' })
  id: number;

  /** 所属工单。 */
  @Column({ name: 'ticket_id', type: 'bigint' })
  ticketId: number;

  /** 回复人（会员或管理员）。 */
  @Column({ name: 'replier_id', type: 'bigint' })
  replierId: number;

  /** 回复人角色：member / distributor / admin。 */
  @Column({ name: 'replier_role', type: 'varchar', length: 16, default: UserRole.MEMBER })
  replierRole: UserRole;

  /** 回复内容。 */
  @Column({ type: 'text' })
  content: string;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @ManyToOne(() => Ticket, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'ticket_id' })
  ticket?: Ticket;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'replier_id' })
  replier?: User;
}
