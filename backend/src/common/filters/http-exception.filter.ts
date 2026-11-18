import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Response } from 'express';
import { ApiResponse } from '../types/api-response.interface';

/** HttpException.getResponse() 可能返回的结构。 */
interface HttpExceptionResponseBody {
  message?: string | string[];
  error?: string;
  code?: number;
  statusCode?: number;
}

/**
 * 全局异常过滤器：统一将异常转换为 { code, data: null, message }。
 * - HttpException：提取其业务错误码（若有）与提示语
 * - 未知异常：记录日志，返回 500 与通用提示，避免泄露内部细节
 */
@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(HttpExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();

    const isHttpException = exception instanceof HttpException;
    const status = isHttpException ? exception.getStatus() : HttpStatus.INTERNAL_SERVER_ERROR;

    let message = '服务器内部错误';
    let code = status;

    if (isHttpException) {
      const body = exception.getResponse();
      if (typeof body === 'string') {
        message = body;
      } else if (body && typeof body === 'object') {
        const parsed = body as HttpExceptionResponseBody;
        if (typeof parsed.code === 'number') {
          code = parsed.code;
        }
        if (Array.isArray(parsed.message)) {
          message = parsed.message.join('；');
        } else if (typeof parsed.message === 'string') {
          message = parsed.message;
        } else if (parsed.error) {
          message = parsed.error;
        }
      }
    } else if (exception instanceof Error) {
      this.logger.error(exception.message, exception.stack);
    }

    const payload: ApiResponse<null> = { code, data: null, message };
    response.status(status).json(payload);
  }
}
