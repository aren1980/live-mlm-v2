import { request } from './client';
import type { Wallet } from '@/types/entities';

/**
 * 查询当前登录用户的佣金钱包。
 * 说明：后端一期（T01-T04）尚未暴露钱包查询 Controller，此契约供前端先行对接，
 * 建议后端补充 `GET /wallet/me`（按 JWT 用户 ID 返回本人钱包）。
 */
export function getMyWallet(): Promise<Wallet> {
  return request<Wallet>({ url: '/wallet/me', method: 'GET' });
}

export const walletApi = {
  me: getMyWallet,
};
