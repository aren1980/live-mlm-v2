import 'reflect-metadata';
import 'dotenv/config';
import { DataSource } from 'typeorm';
import { getDataSourceOptions } from './config/database.config';

/**
 * TypeORM CLI 专用 DataSource（迁移/种子）。
 * 应用运行时的连接由 AppModule 的 TypeOrmModule.forRootAsync 创建，
 * 本文件仅用于 `npm run typeorm -- <command>`。
 */
const dataSource = new DataSource(getDataSourceOptions());

export default dataSource;
