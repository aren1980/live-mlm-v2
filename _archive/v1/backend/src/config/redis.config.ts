import { registerAs } from '@nestjs/config';

export interface RedisConfig {
  host: string;
  port: number;
  password?: string;
  db: number;
  maxRetriesPerRequest: null;
}

/** Redis 连接配置，供 BullMQ 队列使用。 */
export default registerAs('redis', (): RedisConfig => ({
  host: process.env.REDIS_HOST ?? 'localhost',
  port: parseInt(process.env.REDIS_PORT ?? '6379', 10),
  password: process.env.REDIS_PASSWORD || undefined,
  db: parseInt(process.env.REDIS_DB ?? '0', 10),
  // BullMQ 要求为 null，避免 ioredis 默认重试导致任务被静默丢弃
  maxRetriesPerRequest: null,
}));
