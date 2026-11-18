import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { Commission } from '../../entities/commission.entity';
import { Wallet } from '../../entities/wallet.entity';
import { CommissionEngine } from './commission.engine';
import { CommissionService } from './commission.service';
import { CommissionController } from './commission.controller';
import { AdminCommissionService } from './admin-commission.service';
import { AdminCommissionController } from './admin-commission.controller';

/**
 * 佣金模块：既提供可注入的纯函数计算引擎（供 SettlementModule 复用），
 * 也提供佣金明细查询接口（GET /commissions，会员本人 / admin 全部），
 * 以及佣金发放管理接口（GET/POST /admin/commissions，admin 专用）。
 */
@Module({
  imports: [TypeOrmModule.forFeature([Commission, Wallet])],
  controllers: [CommissionController, AdminCommissionController],
  providers: [CommissionEngine, CommissionService, AdminCommissionService],
  exports: [CommissionEngine],
})
export class CommissionModule {}
