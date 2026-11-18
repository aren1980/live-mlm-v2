import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { BullModule } from '@nestjs/bullmq';

import { Order } from '../../entities/order.entity';
import { Product } from '../../entities/product.entity';
import { User } from '../../entities/user.entity';
import { Commission } from '../../entities/commission.entity';
import { Wallet } from '../../entities/wallet.entity';
import { WalletTransaction } from '../../entities/wallet-transaction.entity';
import { SettlementTask } from '../../entities/settlement-task.entity';
import { CommissionConfig } from '../../entities/commission-config.entity';
import { BonusConfig } from '../../entities/bonus-config.entity';
import { SETTLEMENT_QUEUE } from '../../common/constants/queue.constant';
import { SETTLEMENT_TRIGGER } from '../order/settlement-trigger';
import { ReferralModule } from '../referral/referral.module';
import { CommissionModule } from '../commission/commission.module';
import { LevelModule } from '../level/level.module';
import { SettlementService } from './settlement.service';
import { SettlementProcessor } from './settlement.processor';
import { SettlementScheduler } from './settlement.scheduler';
import { SettlementDispatcher } from './settlement.dispatcher';

/**
 * 结算模块：
 * - 注册 settlement 队列与处理器、冷静期解冻调度器；
 * - 通过 SETTLEMENT_TRIGGER token 导出真实 BullMQ 派发实现，供 OrderModule 注入。
 */
@Module({
  imports: [
    TypeOrmModule.forFeature([
      Order,
      Product,
      User,
      Commission,
      Wallet,
      WalletTransaction,
      SettlementTask,
      CommissionConfig,
      BonusConfig,
    ]),
    BullModule.registerQueue({ name: SETTLEMENT_QUEUE }),
    ReferralModule,
    CommissionModule,
    LevelModule,
  ],
  providers: [
    SettlementService,
    SettlementProcessor,
    SettlementScheduler,
    SettlementDispatcher,
    { provide: SETTLEMENT_TRIGGER, useExisting: SettlementDispatcher },
  ],
  exports: [SettlementService, SETTLEMENT_TRIGGER],
})
export class SettlementModule {}
