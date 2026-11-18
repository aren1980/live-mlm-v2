import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Job } from 'bullmq';

import { COOLDOWN_JOB, SETTLEMENT_JOB, SETTLEMENT_QUEUE } from '../../common/constants/queue.constant';
import { SettlementService } from './settlement.service';

/** settlement 队列消费载荷。 */
export interface SettlementJobData {
  orderId: number;
}

/**
 * settlement 队列处理器。
 * - settle-order：订单结算（重试由 BullMQ attempts/backoff 控制，业务幂等由 settlement_tasks 兜底）。
 * - release-frozen-commissions：冷静期解冻定时任务。
 */
@Processor(SETTLEMENT_QUEUE)
export class SettlementProcessor extends WorkerHost {
  constructor(private readonly settlementService: SettlementService) {
    super();
  }

  async process(job: Job<SettlementJobData>): Promise<unknown> {
    switch (job.name) {
      case SETTLEMENT_JOB:
        return this.settlementService.settleOrder(job.data.orderId);
      case COOLDOWN_JOB:
        return this.settlementService.releaseFrozenCommissions();
      default:
        return null;
    }
  }
}
