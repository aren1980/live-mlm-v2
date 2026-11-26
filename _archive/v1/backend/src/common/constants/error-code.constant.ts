/**
 * 业务错误码集中定义。
 * 统一响应中 code=0 表示成功；非 0 为业务错误码，由 BizException 携带并经 HttpExceptionFilter 透出。
 * 分段约定：4xxxx 为业务侧可预期错误，5xxxx 为系统/未知错误。
 */
export const ErrorCode = {
  /** 服务器内部错误 */
  SERVER_ERROR: 50000,
  /** 参数校验失败 */
  VALIDATION_FAILED: 40001,
  /** 未认证 */
  UNAUTHORIZED: 40100,
  /** 无权限 */
  FORBIDDEN: 40300,
  /** 资源不存在（通用） */
  NOT_FOUND: 40400,

  /** 用户已存在 */
  USER_EXISTS: 40101,
  /** 用户不存在 */
  USER_NOT_FOUND: 40102,
  /** 用户名或密码错误 */
  INVALID_CREDENTIALS: 40103,
  /** 账号被冻结/拉黑 */
  USER_DISABLED: 40104,

  /** 邀请码无效 */
  INVALID_REFERRER_CODE: 40201,

  /** 商品不存在 */
  PRODUCT_NOT_FOUND: 40301,
  /** 商品已下架 */
  PRODUCT_OFF_SALE: 40302,

  /** 订单不存在 */
  ORDER_NOT_FOUND: 40401,
  /** 订单状态流转非法 */
  ORDER_STATUS_FORBIDDEN: 40402,

  /** 钱包不存在 */
  WALLET_NOT_FOUND: 40501,
  /** 余额不足 */
  INSUFFICIENT_BALANCE: 40502,

  /** 提现记录不存在 */
  WITHDRAWAL_NOT_FOUND: 40601,
  /** 提现状态流转非法 */
  WITHDRAWAL_STATUS_FORBIDDEN: 40602,
  /** 提现金额低于最低限额 */
  WITHDRAWAL_BELOW_MIN: 40603,

  /** 订单未完成，不能结算 */
  SETTLEMENT_ORDER_NOT_COMPLETED: 40701,
  /** 佣金已过冷静期，一期仅支持冻结期退款追佣 */
  SETTLEMENT_REFUND_NOT_ALLOWED: 40702,

  /** 佣金记录不存在 */
  COMMISSION_NOT_FOUND: 40801,
  /** 佣金状态流转非法 */
  COMMISSION_STATUS_FORBIDDEN: 40802,

  /** 系统配置不存在 */
  CONFIG_NOT_FOUND: 40901,
} as const;

/** 业务错误码联合类型。 */
export type ErrorCodeValue = (typeof ErrorCode)[keyof typeof ErrorCode];
