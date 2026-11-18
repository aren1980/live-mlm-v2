import { request } from './client';
import type { Paginated } from '@/types/api';
import type {
  AdminTeamDetail,
  AdminUserDetail,
  AdminUserItem,
  DashboardAnalytics,
  DashboardStats,
} from '@/types/entities';
import type { Level, UserRole, UserStatus } from '@/types/enums';

/** 会员列表筛选参数（admin）。 */
export interface AdminUserQuery {
  page?: number;
  pageSize?: number;
  keyword?: string;
  role?: UserRole;
  level?: Level;
  status?: UserStatus;
}

/** 会员编辑请求体（admin）。 */
export interface AdminUpdateUserPayload {
  status?: UserStatus;
  level?: Level;
  remark?: string;
}

/** 会员列表（分页 + 搜索 + 筛选）。 */
export function listAdminUsers(params: AdminUserQuery = {}): Promise<Paginated<AdminUserItem>> {
  return request<Paginated<AdminUserItem>>({ url: '/admin/users', method: 'GET', params });
}

/** 会员详情（含钱包/推荐关系/团队规模）。 */
export function getAdminUser(id: number): Promise<AdminUserDetail> {
  return request<AdminUserDetail>({ url: `/admin/users/${id}`, method: 'GET' });
}

/** 编辑会员（封禁/解封、调整职级、备注）。 */
export function updateAdminUser(id: number, payload: AdminUpdateUserPayload): Promise<AdminUserItem> {
  return request<AdminUserItem>({ url: `/admin/users/${id}`, method: 'PATCH', data: payload });
}

/** 某会员的团队/推荐关系。 */
export function getAdminUserTeam(id: number): Promise<AdminTeamDetail> {
  return request<AdminTeamDetail>({ url: `/admin/users/${id}/team`, method: 'GET' });
}

/** 数据看板聚合统计。 */
export function getDashboardStats(): Promise<DashboardStats> {
  return request<DashboardStats>({ url: '/admin/dashboard/stats', method: 'GET' });
}

/** 数据看板分析（图表 + 排行榜 + 环比）。 */
export function getDashboardAnalytics(): Promise<DashboardAnalytics> {
  return request<DashboardAnalytics>({ url: '/admin/dashboard/analytics', method: 'GET' });
}

export const adminApi = {
  listUsers: listAdminUsers,
  getUser: getAdminUser,
  updateUser: updateAdminUser,
  getUserTeam: getAdminUserTeam,
  dashboardStats: getDashboardStats,
  dashboardAnalytics: getDashboardAnalytics,
};
