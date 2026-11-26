import { request } from './client';
import type {
  ReferralAncestor,
  ReferralCodeCheck,
  ReferralDescendant,
  TeamNode,
} from '@/types/entities';

/** 查询祖先链（最多两级）。 */
export function getAncestors(): Promise<ReferralAncestor[]> {
  return request<ReferralAncestor[]>({ url: '/referral/ancestors', method: 'GET' });
}

/** 查询直推/间接后代。 */
export function getDescendants(): Promise<ReferralDescendant[]> {
  return request<ReferralDescendant[]>({ url: '/referral/descendants', method: 'GET' });
}

/** 查询团队树。 */
export function getTeamTree(maxDepth = 2): Promise<TeamNode | null> {
  return request<TeamNode | null>({
    url: '/referral/team-tree',
    method: 'GET',
    params: { maxDepth },
  });
}

/** 校验邀请码（注册前展示推荐人）。 */
export function checkReferralCode(code: string): Promise<ReferralCodeCheck> {
  return request<ReferralCodeCheck>({ url: `/referral/code/${encodeURIComponent(code)}`, method: 'GET' });
}

export const referralApi = {
  ancestors: getAncestors,
  descendants: getDescendants,
  teamTree: getTeamTree,
  checkCode: checkReferralCode,
};
