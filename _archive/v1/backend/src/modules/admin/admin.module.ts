import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { User } from '../../entities/user.entity';
import { Wallet } from '../../entities/wallet.entity';
import { Order } from '../../entities/order.entity';
import { Commission } from '../../entities/commission.entity';
import { PromotionRecord } from '../../entities/promotion-record.entity';
import { ReferralModule } from '../referral/referral.module';
import { AuditModule } from '../audit/audit.module';
import { AdminService } from './admin.service';
import { AdminController } from './admin.controller';
import { AdminPermissionService } from './admin-permission.service';
import { AdminPermissionController } from './admin-permission.controller';

/** 管理后台模块：会员管理 + 数据看板 + 权限管理/操作日志（admin 专用）。 */
@Module({
  imports: [
    TypeOrmModule.forFeature([User, Wallet, Order, Commission, PromotionRecord]),
    ReferralModule,
    AuditModule,
  ],
  controllers: [AdminController, AdminPermissionController],
  providers: [AdminService, AdminPermissionService],
  exports: [AdminService, AdminPermissionService],
})
export class AdminModule {}
