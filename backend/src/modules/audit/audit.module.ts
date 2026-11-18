import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { AuditLog } from '../../entities/audit-log.entity';
import { AuditService } from './audit.service';

/** 操作日志模块：提供可复用的 AuditService，供 auth/admin/config/withdrawal 等模块注入。 */
@Module({
  imports: [TypeOrmModule.forFeature([AuditLog])],
  providers: [AuditService],
  exports: [AuditService],
})
export class AuditModule {}
