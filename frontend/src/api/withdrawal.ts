import { request } from './client';
import type { Paginated } from '@/types/api';
import type { Withdrawal, WithdrawalApplyResult } from '@/types/entities';
import type { WithdrawalMethod, WithdrawalStatus } from '@/types/enums';

/** 提现分页/筛选参数。 */
export interface WithdrawalQuery {
  page?: number;
  pageSize?: number;
  status?: WithdrawalStatus;
}

/** 提现申请请求体。 */
export interface ApplyWithdrawalPayload {
  amount: string;
  method: WithdrawalMethod;
  accountInfo?: string;
}

/** 申请提现。 */
export function applyWithdrawal(payload: ApplyWithdrawalPayload): Promise<WithdrawalApplyResult> {
  return request<WithdrawalApplyResult>({ url: '/withdrawals', method: 'POST', data: payload });
}

/** 提现列表（会员仅本人，admin 全部）。 */
export function listWithdrawals(params: WithdrawalQuery = {}): Promise<Paginated<Withdrawal>> {
  return request<Paginated<Withdrawal>>({ url: '/withdrawals', method: 'GET', params });
}

export const withdrawalApi = {
  apply: applyWithdrawal,
  list: listWithdrawals,
};
