/**
 * 操作日志动作与模块编码集中定义。
 * audit_logs.action/module 以字符串存储，前端筛选时复用同一套常量。
 */
export const AuditAction = {
  /** 管理员登录 */
  LOGIN: 'login',
  /** 创建管理员 */
  ADMIN_CREATE: 'admin_create',
  /** 启用管理员 */
  ADMIN_ENABLE: 'admin_enable',
  /** 禁用管理员 */
  ADMIN_DISABLE: 'admin_disable',
  /** 重置管理员密码 */
  ADMIN_RESET_PASSWORD: 'admin_reset_password',
  /** 修改会员 */
  MEMBER_UPDATE: 'member_update',
  /** 修改系统配置 */
  CONFIG_UPDATE: 'config_update',
  /** 提现审核通过 */
  WITHDRAWAL_APPROVE: 'withdrawal_approve',
  /** 提现审核驳回 */
  WITHDRAWAL_REJECT: 'withdrawal_reject',
  /** 提现打款 */
  WITHDRAWAL_PAID: 'withdrawal_paid',
} as const;

/** 操作日志动作联合类型。 */
export type AuditActionValue = (typeof AuditAction)[keyof typeof AuditAction];

/** 操作日志模块编码。 */
export const AuditModuleCode = {
  AUTH: 'auth',
  ADMIN: 'admin',
  CONFIG: 'config',
  WITHDRAWAL: 'withdrawal',
  TICKET: 'ticket',
} as const;

/** 操作日志模块联合类型。 */
export type AuditModuleCodeValue = (typeof AuditModuleCode)[keyof typeof AuditModuleCode];
