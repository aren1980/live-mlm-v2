/**
 * BullMQ 队列名集中定义，禁止散落字符串字面量。
 */
export const SETTLEMENT_QUEUE = 'settlement';

/** 结算任务名称。 */
export const SETTLEMENT_JOB = 'settle-order';

/** 冷静期解冻任务名称（BullMQ repeatable job，定时把 frozen 佣金转为 settled）。 */
export const COOLDOWN_JOB = 'release-frozen-commissions';
