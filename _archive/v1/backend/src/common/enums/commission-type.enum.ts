/** 佣金类型：4 核心 + 2 可选（对碰/管理默认关闭）。 */
export enum CommissionType {
  /** 零售利润（批发价→零售价差价） */
  RETAIL = 'retail',
  /** 一级推荐奖金 */
  DIRECT = 'direct',
  /** 二级分销奖金 */
  INDIRECT = 'indirect',
  /** 级差奖金 */
  DIFFERENTIAL = 'differential',
  /** 对碰奖金（可选，默认关闭） */
  PAIRING = 'pairing',
  /** 管理奖金（可选，默认关闭） */
  MANAGEMENT = 'management',
}
