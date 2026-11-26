import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { User } from '../../entities/user.entity';
import { Wallet } from '../../entities/wallet.entity';
import { ReferralModule } from '../referral/referral.module';
import { AuditModule } from '../audit/audit.module';
import { AuthService } from './auth.service';
import { AuthController } from './auth.controller';

/**
 * 用户与认证模块。
 * 导出 TypeOrmModule 以便全局 JwtStrategy（AppModule 提供者）注入 User 仓库。
 */
@Module({
  imports: [TypeOrmModule.forFeature([User, Wallet]), ReferralModule, AuditModule],
  controllers: [AuthController],
  providers: [AuthService],
  exports: [AuthService, TypeOrmModule],
})
export class AuthModule {}
