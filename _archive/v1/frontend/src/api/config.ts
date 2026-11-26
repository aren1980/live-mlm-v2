import { request } from './client';
import type { BonusConfig, CommissionConfig, SystemConfigs } from '@/types/entities';
import type { Level } from '@/types/enums';

/** 职级佣金配置更新请求体。 */
export interface UpdateCommissionConfigPayload {
  name?: string;
  directRate?: string;
  indirectRate?: string;
  pvRequirement?: number;
  enabled?: boolean;
}

/** 奖金/参数配置更新请求体。 */
export interface UpdateBonusConfigPayload {
  enabled?: boolean;
  params?: Record<string, unknown>;
}

/** 读取全部系统配置。 */
export function getSystemConfigs(): Promise<SystemConfigs> {
  return request<SystemConfigs>({ url: '/admin/configs', method: 'GET' });
}

/** 更新某职级的佣金比例/门槛/启用状态。 */
export function updateCommissionConfig(
  level: Level,
  payload: UpdateCommissionConfigPayload,
): Promise<CommissionConfig> {
  return request<CommissionConfig>({
    url: `/admin/configs/commission/${level}`,
    method: 'PUT',
    data: payload,
  });
}

/** 更新某奖金/参数配置。 */
export function updateBonusConfig(
  code: string,
  payload: UpdateBonusConfigPayload,
): Promise<BonusConfig> {
  return request<BonusConfig>({
    url: `/admin/configs/bonus/${code}`,
    method: 'PUT',
    data: payload,
  });
}

export const configApi = {
  getAll: getSystemConfigs,
  updateCommission: updateCommissionConfig,
  updateBonus: updateBonusConfig,
};
