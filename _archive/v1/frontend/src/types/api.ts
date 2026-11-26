import type { SafeUser } from './entities';

/** 统一 API 响应结构（与后端 TransformInterceptor 对齐）。 */
export interface ApiResponse<T = unknown> {
  code: number;
  data: T | null;
  message: string;
}

/** 分页查询通用参数。 */
export interface PaginationQuery {
  page?: number;
  pageSize?: number;
}

/** 后端统一分页返回结构（items 字段与 NestJS Service 对齐）。 */
export interface Paginated<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}

/** 登录/注册返回结构。 */
export interface AuthResult {
  accessToken: string;
  user: SafeUser;
}

/** 登录请求体（identifier 支持用户名或手机号）。 */
export interface LoginPayload {
  identifier: string;
  password: string;
}

/** 注册请求体。 */
export interface RegisterPayload {
  username: string;
  phone?: string;
  email?: string;
  password: string;
  referrerCode?: string;
}
