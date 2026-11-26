import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { Order } from '../../entities/order.entity';
import { Commission } from '../../entities/commission.entity';
import { User } from '../../entities/user.entity';
import { ReportsService } from './reports.service';
import { ReportsController } from './reports.controller';

/** 报表中心模块（admin 专用）：订单/佣金/业绩报表 + CSV 导出。 */
@Module({
  imports: [TypeOrmModule.forFeature([Order, Commission, User])],
  controllers: [ReportsController],
  providers: [ReportsService],
  exports: [ReportsService],
})
export class ReportsModule {}
