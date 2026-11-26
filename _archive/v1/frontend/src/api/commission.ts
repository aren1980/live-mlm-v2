import { request } from './client';
import type { Paginated } from '@/types/api';
import type { AdminCommissionItem, Commission, CommissionStats } from '@/types/entities';
import type { CommissionStatus, CommissionType } from '@/types/enums';

/**
 * 佣金明细分页/筛选参数（会员端）。
 * 会员返回本人、admin 返回全部，支持 status 筛选与分页。
 */
export interface CommissionQuery {
  page?: number;
  pageSize?: number;
  status?: CommissionStatus;
}

/** 佣金发放管理（admin）分页/筛选参数。 */
export interface AdminCommissionQuery {
  page?: number;
  pageSize?: number;
  status?: CommissionStatus;
  type?: CommissionType;
  beneficiaryId?: number;
}

/** 佣金明细列表。 */
export function listCommissions(params: CommissionQuery = {}): Promise<Paginated<Commission>> {
  return request<Paginated<Commission>>({ url: '/commissions', method: 'GET', params });
}

/** 全部佣金列表（admin）。 */
export function listAdminCommissions(
  params: AdminCommissionQuery = {},
): Promise<Paginated<AdminCommissionItem>> {
  return request<Paginated<AdminCommissionItem>>({ url: '/admin/commissions', method: 'GET', params });
}

/** 佣金汇总统计（admin）。 */
export function getCommissionStats(): Promise<CommissionStats> {
  return request<CommissionStats>({ url: '/admin/commissions/stats', method: 'GET' });
}

/** 手动解冻单条冻结佣金（admin）。 */
export function releaseCommission(id: number): Promise<Commission> {
  return request<Commission>({ url: `/admin/commissions/${id}/release`, method: 'POST' });
}

export const commissionApi = {
  list: listCommissions,
  adminList: listAdminCommissions,
  stats: getCommissionStats,
  release: releaseCommission,
};
