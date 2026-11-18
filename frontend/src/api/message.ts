import { request } from './client';
import type { Paginated } from '@/types/api';
import type { Message, MessagePage } from '@/types/entities';
import type { MessageType } from '@/types/enums';

/** 消息列表查询参数（会员/管理员共用，userId 仅供 admin）。 */
export interface MessageQuery {
  page?: number;
  pageSize?: number;
  type?: MessageType;
  userId?: number;
}

/** 创建消息/公告请求体。 */
export interface CreateMessagePayload {
  type: MessageType;
  title: string;
  content: string;
  userId?: number;
}

/** 查询当前用户消息列表（含未读数）。 */
export function listMessages(params: MessageQuery = {}): Promise<MessagePage> {
  return request<MessagePage>({ url: '/messages', method: 'GET', params });
}

/** 查询当前用户未读消息数。 */
export function getUnreadCount(): Promise<{ count: number }> {
  return request<{ count: number }>({ url: '/messages/unread-count', method: 'GET' });
}

/** 标记单条消息已读。 */
export function markMessageRead(id: number): Promise<Message> {
  return request<Message>({ url: `/messages/${id}/read`, method: 'POST' });
}

/** 全部标记已读。 */
export function markAllMessagesRead(): Promise<{ updated: number }> {
  return request<{ updated: number }>({ url: '/messages/read-all', method: 'POST' });
}

/** 查看全部消息（admin）。 */
export function listAdminMessages(params: MessageQuery = {}): Promise<Paginated<Message>> {
  return request<Paginated<Message>>({ url: '/admin/messages', method: 'GET', params });
}

/** 发布公告/通知（admin）。 */
export function createMessage(payload: CreateMessagePayload): Promise<Message> {
  return request<Message>({ url: '/admin/messages', method: 'POST', data: payload });
}

export const messageApi = {
  list: listMessages,
  unreadCount: getUnreadCount,
  markRead: markMessageRead,
  readAll: markAllMessagesRead,
  adminList: listAdminMessages,
  create: createMessage,
};
