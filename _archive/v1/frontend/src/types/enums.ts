/** 与后端 src/common/enums 对齐的状态机枚举。 */

export enum OrderStatus {
  PENDING = 'pending',
  PAID = 'paid',
  SHIPPED = 'shipped',
  COMPLETED = 'completed',
  CANCELLED = 'cancelled',
  REFUNDED = 'refunded',
}

export enum WithdrawalStatus {
  PENDING = 'pending',
  APPROVED = 'approved',
  REJECTED = 'rejected',
  PAID = 'paid',
}

export enum CommissionStatus {
  PENDING = 'pending',
  FROZEN = 'frozen',
  SETTLED = 'settled',
  WITHDRAWN = 'withdrawn',
  REFUNDED = 'refunded',
}

export enum CommissionType {
  RETAIL = 'retail',
  DIRECT = 'direct',
  INDIRECT = 'indirect',
  DIFFERENTIAL = 'differential',
  PAIRING = 'pairing',
  MANAGEMENT = 'management',
}

export enum UserRole {
  MEMBER = 'member',
  DISTRIBUTOR = 'distributor',
  ADMIN = 'admin',
}

export enum UserStatus {
  ACTIVE = 'active',
  FROZEN = 'frozen',
  BLACKLISTED = 'blacklisted',
}

export enum ProductCategory {
  PRODUCT = 'product',
  COURSE = 'course',
}

export enum ProductStatus {
  ON_SALE = 'on_sale',
  OFF_SALE = 'off_sale',
}

export enum SettlementStatus {
  PENDING = 'pending',
  RUNNING = 'running',
  DONE = 'done',
  FAILED = 'failed',
}

export enum WithdrawalMethod {
  BANK = 'bank',
  WECHAT = 'wechat',
  ALIPAY = 'alipay',
}

export enum Level {
  V1 = 'V1',
  V2 = 'V2',
  V3 = 'V3',
  V4 = 'V4',
  V5 = 'V5',
}

/** 钱包流水方向。 */
export enum WalletTransactionType {
  CREDIT = 'credit',
  DEBIT = 'debit',
}

/** 消息类型。 */
export enum MessageType {
  ANNOUNCEMENT = 'announcement',
  NOTIFICATION = 'notification',
}

/** 工单状态。 */
export enum TicketStatus {
  OPEN = 'open',
  PROCESSING = 'processing',
  CLOSED = 'closed',
}

/** 工单优先级。 */
export enum TicketPriority {
  LOW = 'low',
  MEDIUM = 'medium',
  HIGH = 'high',
}

/** 可选奖金编码。 */
export type BonusCode = 'pairing' | 'management';
