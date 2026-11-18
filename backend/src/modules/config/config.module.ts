import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { CommissionConfig } from '../../entities/commission-config.entity';
import { BonusConfig } from '../../entities/bonus-config.entity';
import { AuditModule } from '../audit/audit.module';
import { SystemConfigService } from './config.service';
import { SystemConfigController } from './config.controller';

/** 系统设置模块（admin 专用）。类名加 System 前缀以区分 @nestjs/config 的 ConfigModule。 */
@Module({
  imports: [TypeOrmModule.forFeature([CommissionConfig, BonusConfig]), AuditModule],
  controllers: [SystemConfigController],
  providers: [SystemConfigService],
  exports: [SystemConfigService],
})
export class SystemConfigModule {}
