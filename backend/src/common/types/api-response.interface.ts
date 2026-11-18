/**
 * 统一 API 响应结构（跨前后端共享约定）。
 * - code = 0 表示成功，非 0 为业务错误码
 * - data 为业务数据，失败时为 null
 * - message 为人类可读提示
 */
export interface ApiResponse<T = unknown> {
  code: number;
  data: T | null;
  message: string;
}
