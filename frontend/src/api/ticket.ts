import { request } from './client';
import type { Paginated } from '@/types/api';
import type { Ticket, TicketDetail, TicketReply } from '@/types/entities';
import type { TicketPriority, TicketStatus } from '@/types/enums';

/** 工单列表查询参数（会员/admin 共用，userId 仅供 admin）。 */
export interface TicketQuery {
  page?: number;
  pageSize?: number;
  status?: TicketStatus;
  priority?: TicketPriority;
  userId?: number;
}

/** 提交工单请求体。 */
export interface CreateTicketPayload {
  subject: string;
  content: string;
  priority?: TicketPriority;
}

/** 工单回复请求体。 */
export interface CreateReplyPayload {
  content: string;
}

/** 工单状态流转请求体（admin）。 */
export interface UpdateTicketStatusPayload {
  status: TicketStatus;
}

/** 会员查询本人工单列表。 */
export function listTickets(params: TicketQuery = {}): Promise<Paginated<Ticket>> {
  return request<Paginated<Ticket>>({ url: '/tickets', method: 'GET', params });
}

/** 会员提交工单。 */
export function createTicket(payload: CreateTicketPayload): Promise<Ticket> {
  return request<Ticket>({ url: '/tickets', method: 'POST', data: payload });
}

/** 工单详情（含回复）。 */
export function getTicket(id: number): Promise<TicketDetail> {
  return request<TicketDetail>({ url: `/tickets/${id}`, method: 'GET' });
}

/** 会员回复工单。 */
export function createTicketReply(id: number, payload: CreateReplyPayload): Promise<TicketReply> {
  return request<TicketReply>({ url: `/tickets/${id}/replies`, method: 'POST', data: payload });
}

/** 查看全部工单（admin）。 */
export function listAdminTickets(params: TicketQuery = {}): Promise<Paginated<Ticket>> {
  return request<Paginated<Ticket>>({ url: '/admin/tickets', method: 'GET', params });
}

/** 处理/关闭工单（admin）。 */
export function updateTicketStatus(id: number, payload: UpdateTicketStatusPayload): Promise<Ticket> {
  return request<Ticket>({ url: `/admin/tickets/${id}/status`, method: 'PATCH', data: payload });
}

/** 管理员回复工单。 */
export function createAdminTicketReply(id: number, payload: CreateReplyPayload): Promise<TicketReply> {
  return request<TicketReply>({ url: `/admin/tickets/${id}/replies`, method: 'POST', data: payload });
}

export const ticketApi = {
  list: listTickets,
  create: createTicket,
  get: getTicket,
  reply: createTicketReply,
  adminList: listAdminTickets,
  updateStatus: updateTicketStatus,
  adminReply: createAdminTicketReply,
};
