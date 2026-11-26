/** 工单状态机：open（待处理）→ processing（处理中）→ closed（已关闭）。 */
export enum TicketStatus {
  OPEN = 'open',
  PROCESSING = 'processing',
  CLOSED = 'closed',
}
