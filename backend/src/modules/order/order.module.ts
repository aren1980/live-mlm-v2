import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { Order } from '../../entities/order.entity';
import { Product } from '../../entities/product.entity';
import { OrderService } from './order.service';
import { OrderController } from './order.controller';
import { SettlementModule } from '../settlement/settlement.module';

/**
 * 订单模块。
 * 通过导入 SettlementModule 获取真实结算触发实现（SETTLEMENT_TRIGGER token → BullMQ 派发），
 * 订单完成后 `OrderService.complete` 会向 settlement 队列投递幂等结算任务。
 */
@Module({
  imports: [TypeOrmModule.forFeature([Order, Product]), SettlementModule],
  controllers: [OrderController],
  providers: [OrderService],
  exports: [OrderService],
})
export class OrderModule {}
