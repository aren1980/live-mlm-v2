import { request } from './client';
import type { Paginated } from '@/types/api';
import type { Wallet, WalletTransaction } from '@/types/entities';
import type { WalletTransactionType } from '@/types/enums';

/** 钱包流水查询参数（会员/管理员共用，userId 仅供 admin）。 */
export interface WalletTransactionQuery {
  page?: number;
  pageSize?: number;
  type?: WalletTransactionType;
  userId?: number;
}

/** 查询当前登录用户的佣金钱包。 */
export function getMyWallet(): Promise<Wallet> {
  return request<Wallet>({ url: '/wallet/me', method: 'GET' });
}

/** 查询本人钱包流水。 */
export function listWalletTransactions(
  params: WalletTransactionQuery = {},
): Promise<Paginated<WalletTransaction>> {
  return request<Paginated<WalletTransaction>>({ url: '/wallet/transactions', method: 'GET', params });
}

/** 查询全部钱包流水（admin）。 */
export function listAdminWalletTransactions(
  params: WalletTransactionQuery = {},
): Promise<Paginated<WalletTransaction>> {
  return request<Paginated<WalletTransaction>>({
    url: '/admin/wallet/transactions',
    method: 'GET',
    params,
  });
}

export const walletApi = {
  me: getMyWallet,
  transactions: listWalletTransactions,
  adminTransactions: listAdminWalletTransactions,
};
