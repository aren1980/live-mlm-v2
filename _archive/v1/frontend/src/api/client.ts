import axios, { AxiosError, type AxiosRequestConfig } from 'axios';
import { getToken, clearToken } from '@/utils/token';
import { useAuthStore } from '@/store/auth.store';
import type { ApiResponse } from '@/types/api';

/** API 基础路径：默认走 Vite 开发代理 /api，生产可用 VITE_API_BASE_URL 覆盖。 */
export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? '/api';

/** 业务/网络错误：统一携带 code（业务错误码或 HTTP 状态码）与可读 message。 */
export class ApiError extends Error {
  readonly code: number;
  readonly status?: number;

  constructor(message: string, code: number, status?: number) {
    super(message);
    this.name = 'ApiError';
    this.code = code;
    this.status = status;
  }
}

/** 全局 axios 实例。 */
export const http = axios.create({
  baseURL: API_BASE_URL,
  timeout: 15000,
});

// 请求拦截：自动附加 Bearer Token
http.interceptors.request.use((config) => {
  const token = getToken();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// 响应拦截：统一抽取后端错误信息；401 时清理凭证并跳转登录。
http.interceptors.response.use(
  (response) => response,
  (error: AxiosError<ApiResponse<null>>) => {
    const status = error.response?.status;
    const data = error.response?.data;

    if (status === 401) {
      clearToken();
      useAuthStore.getState().logout();
      if (window.location.pathname !== '/login') {
        window.location.assign('/login');
      }
    }

    const message =
      data?.message ??
      (error.code === 'ECONNABORTED' ? '请求超时，请稍后重试' : error.message ?? '网络请求失败');
    const code = data?.code ?? status ?? -1;
    return Promise.reject(new ApiError(message, code, status));
  },
);

/**
 * 通用请求封装：发送请求并自动解包统一响应 { code, data, message }。
 * code !== 0 时抛出 ApiError，调用方拿到的直接是业务数据 T。
 */
export async function request<T>(config: AxiosRequestConfig): Promise<T> {
  const res = await http.request<ApiResponse<T>>(config);
  const payload = res.data;
  if (payload.code !== 0) {
    throw new ApiError(payload.message || '请求失败', payload.code, res.status);
  }
  return payload.data as T;
}

/** 通用请求封装：返回完整 ApiResponse（需读取 code/message 时使用）。 */
export async function requestRaw<T>(config: AxiosRequestConfig): Promise<ApiResponse<T>> {
  const res = await http.request<ApiResponse<T>>(config);
  return res.data;
}
