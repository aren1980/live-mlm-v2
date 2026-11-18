/**
 * 结算触发钩子。
 * T03 仅定义契约并注入占位实现（记录日志），
 * T04 由 SettlementModule 提供真实实现（BullMQ 结算任务 + 幂等），
 * 避免订单模块在本阶段强依赖队列/Redis。
 */
export const SETTLEMENT_TRIGGER = 'SETTLEMENT_TRIGGER';

export interface SettlementTrigger {
  /** 订单完成后触发结算。 */
  trigger(orderId: number): Promise<void>;
}
