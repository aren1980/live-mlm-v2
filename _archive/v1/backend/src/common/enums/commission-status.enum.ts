/**
 * 佣金状态：pending（待入账）→ frozen（冷静期冻结）→ settled（可提现）→ withdrawn（已提现）。
 * 退款时直接从 frozen 扣减，避免向已提现账户追讨坏账。
 */
export enum CommissionStatus {
  PENDING = 'pending',
  FROZEN = 'frozen',
  SETTLED = 'settled',
  WITHDRAWN = 'withdrawn',
  /** 退款追佣（冷静期内冻结佣金被原路扣回） */
  REFUNDED = 'refunded',
}
