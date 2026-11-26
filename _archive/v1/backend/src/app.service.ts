import { Injectable } from '@nestjs/common';

export interface HealthStatus {
  status: string;
}

@Injectable()
export class AppService {
  /** 返回服务存活状态，供探活与前端连通性校验使用。 */
  getHealth(): HealthStatus {
    return { status: 'ok' };
  }
}
