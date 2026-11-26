import { request } from './client';
import type { AuthResult, LoginPayload, RegisterPayload } from '@/types/api';
import type { SafeUser } from '@/types/entities';

/** 用户注册。 */
export function register(payload: RegisterPayload): Promise<AuthResult> {
  return request<AuthResult>({ url: '/auth/register', method: 'POST', data: payload });
}

/** 用户登录。 */
export function login(payload: LoginPayload): Promise<AuthResult> {
  return request<AuthResult>({ url: '/auth/login', method: 'POST', data: payload });
}

/** 查询当前登录用户资料。 */
export function fetchMe(): Promise<SafeUser> {
  return request<SafeUser>({ url: '/auth/me', method: 'GET' });
}

export const authApi = {
  register,
  login,
  me: fetchMe,
};
