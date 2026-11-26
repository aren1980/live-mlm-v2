import { request } from './client';
import type { Paginated } from '@/types/api';
import type { NetworkMemberItem, NetworkSearchItem, NetworkStats, NetworkTreeNode } from '@/types/entities';
import type { Level } from '@/types/enums';

/** 网络管理下级列表查询参数。 */
export interface NetworkMembersQuery {
  userId: number;
  page?: number;
  pageSize?: number;
  keyword?: string;
  level?: Level;
}

/** 完整团队网络树（admin）。 */
export function getNetworkTree(root?: number, maxDepth = 3): Promise<NetworkTreeNode[]> {
  return request<NetworkTreeNode[]>({
    url: '/admin/network/tree',
    method: 'GET',
    params: { root, maxDepth },
  });
}

/** 某会员下级列表（admin）。 */
export function getNetworkMembers(params: NetworkMembersQuery): Promise<Paginated<NetworkMemberItem>> {
  return request<Paginated<NetworkMemberItem>>({
    url: '/admin/network/members',
    method: 'GET',
    params,
  });
}

/** 搜索会员（admin）。 */
export function searchNetworkMembers(keyword: string): Promise<NetworkSearchItem[]> {
  return request<NetworkSearchItem[]>({
    url: '/admin/network/search',
    method: 'GET',
    params: { keyword },
  });
}

/** 网络统计（admin）。 */
export function getNetworkStats(): Promise<NetworkStats> {
  return request<NetworkStats>({ url: '/admin/network/stats', method: 'GET' });
}

export const networkApi = {
  tree: getNetworkTree,
  members: getNetworkMembers,
  search: searchNetworkMembers,
  stats: getNetworkStats,
};
