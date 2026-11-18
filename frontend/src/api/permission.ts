import { request } from './client';
import type { Paginated } from '@/types/api';
import type { AdminAccountItem, AuditLog } from '@/types/entities';
import type { UserStatus } from '@/types/enums';

/** 管理员列表查询参数（admin）。 */
export interface AdminQuery {
  page?: number;
  pageSize?: number;
  keyword?: string;
  status?: UserStatus;
}

/** 创建管理员请求体。 */
export interface CreateAdminPayload {
  username: string;
  password: string;
  phone?: string;
}

/** 启用/禁用管理员请求体。 */
export interface UpdateAdminStatusPayload {
  status: UserStatus;
}

/** 重置管理员密码请求体。 */
export interface ResetPasswordPayload {
  password: string;
}

/** 操作日志查询参数（admin）。 */
export interface AuditLogQuery {
  page?: number;
  pageSize?: number;
  adminId?: number;
  action?: string;
  module?: string;
}

/** 管理员列表（分页 + 搜索 + 状态筛选）。 */
export function listAdmins(params: AdminQuery = {}): Promise<Paginated<AdminAccountItem>> {
  return request<Paginated<AdminAccountItem>>({ url: '/admin/admins', method: 'GET', params });
}

/** 创建管理员账号。 */
export function createAdmin(payload: CreateAdminPayload): Promise<AdminAccountItem> {
  return request<AdminAccountItem>({ url: '/admin/admins', method: 'POST', data: payload });
}

/** 启用/禁用管理员。 */
export function updateAdminStatus(id: number, payload: UpdateAdminStatusPayload): Promise<AdminAccountItem> {
  return request<AdminAccountItem>({ url: `/admin/admins/${id}/status`, method: 'PATCH', data: payload });
}

/** 重置管理员密码。 */
export function resetAdminPassword(id: number, payload: ResetPasswordPayload): Promise<AdminAccountItem> {
  return request<AdminAccountItem>({ url: `/admin/admins/${id}/reset-password`, method: 'POST', data: payload });
}

/** 操作日志列表（分页 + 筛选）。 */
export function listAuditLogs(params: AuditLogQuery = {}): Promise<Paginated<AuditLog>> {
  return request<Paginated<AuditLog>>({ url: '/admin/audit-logs', method: 'GET', params });
}

export const permissionApi = {
  listAdmins,
  createAdmin,
  updateAdminStatus,
  resetAdminPassword,
  listAuditLogs,
};
