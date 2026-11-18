import { http, request } from './client';
import type { Paginated } from '@/types/api';
import type {
  CommissionReportRow,
  OrderReportRow,
  PerformanceReportRow,
} from '@/types/entities';
import type { CommissionStatus, CommissionType, OrderStatus } from '@/types/enums';

/** 订单报表筛选参数。 */
export interface OrderReportQuery {
  from?: string;
  to?: string;
  status?: OrderStatus;
  page?: number;
  pageSize?: number;
}

/** 佣金报表筛选参数。 */
export interface CommissionReportQuery {
  from?: string;
  to?: string;
  type?: CommissionType;
  status?: CommissionStatus;
  page?: number;
  pageSize?: number;
}

/** 业绩报表筛选参数。 */
export interface PerformanceReportQuery {
  from?: string;
  to?: string;
  page?: number;
  pageSize?: number;
}

/** 订单报表。 */
export function listOrderReport(params: OrderReportQuery = {}): Promise<Paginated<OrderReportRow>> {
  return request<Paginated<OrderReportRow>>({ url: '/admin/reports/orders', method: 'GET', params });
}

/** 佣金报表。 */
export function listCommissionReport(
  params: CommissionReportQuery = {},
): Promise<Paginated<CommissionReportRow>> {
  return request<Paginated<CommissionReportRow>>({
    url: '/admin/reports/commissions',
    method: 'GET',
    params,
  });
}

/** 业绩报表。 */
export function listPerformanceReport(
  params: PerformanceReportQuery = {},
): Promise<Paginated<PerformanceReportRow>> {
  return request<Paginated<PerformanceReportRow>>({
    url: '/admin/reports/performance',
    method: 'GET',
    params,
  });
}

/** 以 Blob 方式下载后端生成的 CSV 并触发浏览器保存。 */
async function downloadCsv(url: string, params: Record<string, unknown>, filename: string): Promise<void> {
  const res = await http.get<Blob>(url, { params, responseType: 'blob' });
  const blob =
    res.data instanceof Blob ? res.data : new Blob([res.data], { type: 'text/csv;charset=utf-8' });
  const href = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = href;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(href);
}

/** 导出订单报表 CSV。 */
export function exportOrderReport(params: OrderReportQuery = {}): Promise<void> {
  return downloadCsv('/admin/reports/orders/export', params as Record<string, unknown>, '订单报表.csv');
}

/** 导出佣金报表 CSV。 */
export function exportCommissionReport(params: CommissionReportQuery = {}): Promise<void> {
  return downloadCsv(
    '/admin/reports/commissions/export',
    params as Record<string, unknown>,
    '佣金报表.csv',
  );
}

/** 导出业绩报表 CSV。 */
export function exportPerformanceReport(params: PerformanceReportQuery = {}): Promise<void> {
  return downloadCsv(
    '/admin/reports/performance/export',
    params as Record<string, unknown>,
    '业绩报表.csv',
  );
}

export const reportsApi = {
  orderReport: listOrderReport,
  commissionReport: listCommissionReport,
  performanceReport: listPerformanceReport,
  exportOrderReport,
  exportCommissionReport,
  exportPerformanceReport,
};
