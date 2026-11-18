import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';

import { COOLDOWN_JOB, SETTLEMENT_QUEUE } from '../../common/constants/queue.constant';

/**
 * 冷静期解冻调度器：应用启动时注册 BullMQ repeatable job，
 * 每小时执行一次 release-frozen-commissions。
 */
@Injectable()
export class SettlementScheduler implements OnModuleInit {
  private readonly logger = new Logger(SettlementScheduler.name);

  constructor(@InjectQueue(SETTLEMENT_QUEUE) private readonly queue: Queue) {}

  async onModuleInit(): Promise<void> {
    await this.queue.add(
      COOLDOWN_JOB,
      {},
      {
        jobId: COOLDOWN_JOB,
        repeat: { every: 60 * 60 * 1000 },
        removeOnComplete: true,
        removeOnFail: 100,
      },
    );
    this.logger.log('冷静期解冻 repeatable job 已注册（每小时一次）');
  }
}
