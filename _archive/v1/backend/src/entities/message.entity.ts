import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';

import { MessageType } from '../common/enums';
import { User } from './user.entity';

/**
 * 消息表：userId 为空表示面向全体会员的公告，否则为个人通知。
 * 注意：本表为 MVP 简化设计，公告（userId IS NULL）的已读状态为全局共享，
 * 不区分单个会员的公告已读进度。
 */
@Entity('messages')
@Index('idx_messages_user_id', ['userId'])
@Index('idx_messages_type', ['type'])
@Index('idx_messages_is_read', ['isRead'])
export class Message {
  @PrimaryGeneratedColumn({ type: 'bigint' })
  id: number;

  /** 接收用户（公告为空）。 */
  @Column({ name: 'user_id', type: 'bigint', nullable: true })
  userId: number | null;

  /** 消息类型：announcement（公告）/ notification（通知）。 */
  @Column({ type: 'varchar', length: 16, default: MessageType.NOTIFICATION })
  type: MessageType;

  /** 标题。 */
  @Column({ type: 'varchar', length: 255 })
  title: string;

  /** 正文。 */
  @Column({ type: 'text' })
  content: string;

  /** 是否已读。 */
  @Column({ name: 'is_read', type: 'boolean', default: false })
  isRead: boolean;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @ManyToOne(() => User, { nullable: true, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user?: User | null;
}
