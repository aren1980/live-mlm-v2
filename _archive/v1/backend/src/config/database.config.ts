import { registerAs } from '@nestjs/config';
import { TypeOrmModuleOptions } from '@nestjs/typeorm';
import { DataSourceOptions } from 'typeorm';
import { join } from 'path';

import { SnakeNamingStrategy } from '../common/database/naming-strategy';

export interface DatabaseConfig {
  type: 'postgres';
  host: string;
  port: number;
  username: string;
  password: string;
  database: string;
  synchronize: boolean;
  logging: boolean;
}

/** 读取 .env 中的 PostgreSQL 连接参数。 */
export function getDatabaseConfig(): DatabaseConfig {
  return {
    type: 'postgres',
    host: process.env.DB_HOST ?? 'localhost',
    port: parseInt(process.env.DB_PORT ?? '5432', 10),
    username: process.env.DB_USERNAME ?? 'postgres',
    password: process.env.DB_PASSWORD ?? 'postgres',
    database: process.env.DB_DATABASE ?? 'mlm',
    synchronize: process.env.DB_SYNCHRONIZE === 'true',
    logging: process.env.DB_LOGGING === 'true',
  };
}

export default registerAs('database', (): DatabaseConfig => getDatabaseConfig());

/**
 * NestJS 应用运行时的 TypeORM 配置。
 * 实体通过各业务模块的 TypeOrmModule.forFeature() 自动加载（T02 起）。
 */
export function getTypeOrmModuleOptions(): TypeOrmModuleOptions {
  const base = getDatabaseConfig();
  return {
    ...base,
    autoLoadEntities: true,
    entities: [],
    namingStrategy: new SnakeNamingStrategy(),
  };
}

/**
 * TypeORM CLI（迁移/种子）使用的 DataSource 配置。
 * 实体与迁移通过 glob 显式加载（T02 填充 entities 与 migrations）。
 */
export function getDataSourceOptions(): DataSourceOptions {
  const base = getDatabaseConfig();
  return {
    ...base,
    entities: [join(__dirname, '..', 'entities', '*.entity.{ts,js}')],
    migrations: [join(__dirname, '..', 'migrations', '*.{ts,js}')],
    namingStrategy: new SnakeNamingStrategy(),
  };
}
