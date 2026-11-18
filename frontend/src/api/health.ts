import { request } from './client';

export interface HealthData {
  status: string;
}

/** 调用后端健康检查接口。 */
export async function fetchHealth(): Promise<HealthData> {
  return request<HealthData>({ url: '/health', method: 'GET' });
}

export const healthApi = {
  getHealth: fetchHealth,
};
