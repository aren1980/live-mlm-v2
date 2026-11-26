import { http, ApiError } from './client';
import type { ApiResponse } from '@/types/api';

/** 上传图片返回结果。 */
export interface UploadImageResult {
  url: string;
}

/**
 * 上传单张图片（jpg/png/webp，≤5MB）。
 * 使用 axios 实例以便自动附加 Bearer Token；Content-Type 由 axios 依据 FormData 自动设置。
 */
export async function uploadImage(file: File): Promise<UploadImageResult> {
  const formData = new FormData();
  formData.append('file', file);

  const res = await http.post<ApiResponse<UploadImageResult>>('/upload/image', formData);
  if (res.data.code !== 0) {
    throw new ApiError(res.data.message || '上传失败', res.data.code, res.status);
  }
  return res.data.data as UploadImageResult;
}
