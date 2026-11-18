import { Injectable } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';

import { SETTLEMENT_JOB, SETTLEMENT_QUEUE } from '../../common/constants/queue.constant';
import { SettlementTrigger } from '../order/settlement-trigger';

/**
 * 结算触发钩子的真实实现：向 settlement 队列投递 BullMQ 任务。
 * 幂等由 SettlementService.settleOrder 的 settlement_tasks 唯一约束兜底。
 */
@Injectable()
export class SettlementDispatcher implements SettlementTrigger {
  constructor(@InjectQueue(SETTLEMENT_QUEUE) private readonly queue: Queue) {}

  async trigger(orderId: number): Promise<void> {
    await this.queue.add(
      SETTLEMENT_JOB,
      { orderId },
      {
        attempts: 5,
        backoff: { type: 'exponential', delay: 2000 },
        removeOnComplete: true,
        removeOnFail: 100,
      },
    );
  }
}
