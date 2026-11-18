import { HttpException, HttpStatus } from '@nestjs/common';

/** 业务异常响应体，附带业务错误码。 */
export interface BizExceptionResponse {
  code: number;
  message: string;
}

/**
 * 业务异常：携带自定义业务错误码（code 非 0），由 HttpExceptionFilter 统一解析。
 * 默认 HTTP 状态码为 400，可显式覆盖。
 */
export class BizException extends HttpException {
  constructor(message: string, code: number, httpStatus: number = HttpStatus.BAD_REQUEST) {
    const body: BizExceptionResponse = { code, message };
    super(body, httpStatus);
  }
}
