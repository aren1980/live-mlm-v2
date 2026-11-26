/** 提现状态机：pending → approved → paid（可 rejected）。 */
export enum WithdrawalStatus {
  PENDING = 'pending',
  APPROVED = 'approved',
  REJECTED = 'rejected',
  PAID = 'paid',
}
