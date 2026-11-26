import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from '@nestjs/common';
import { map, Observable } from 'rxjs';
import { ApiResponse } from '../types/api-response.interface';

/**
 * 全局响应拦截器：将控制器返回的数据包装为统一结构。
 * 成功响应 → { code: 0, data, message: 'ok' }。
 */
@Injectable()
export class TransformInterceptor<T> implements NestInterceptor<T, ApiResponse<T>> {
  intercept(_context: ExecutionContext, next: CallHandler<T>): Observable<ApiResponse<T>> {
    return next.handle().pipe(
      map((data: T): ApiResponse<T> => ({ code: 0, data: data ?? null, message: 'ok' })),
    );
  }
}
