import { registerAs } from '@nestjs/config';

export interface AppConfig {
  env: string;
  port: number;
  globalPrefix: string;
  corsOrigin: string[];
}

/** 应用级配置：环境、端口、全局前缀、跨域来源。 */
export default registerAs('app', (): AppConfig => ({
  env: process.env.NODE_ENV ?? 'development',
  port: parseInt(process.env.PORT ?? '3000', 10),
  globalPrefix: process.env.GLOBAL_PREFIX ?? 'api',
  corsOrigin: (process.env.CORS_ORIGIN ?? 'http://localhost:5173')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean),
}));
