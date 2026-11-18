/**
 * 枚举 → 中文标签映射（与后端 common/enums 对齐）。
 * 集中定义，禁止在页面散落字符串字面量。
 */
import {
  CommissionStatus,
  CommissionType,
  Level,
  MessageType,
  OrderStatus,
  ProductCategory,
  ProductStatus,
  UserRole,
  UserStatus,
  WalletTransactionType,
  WithdrawalMethod,
  WithdrawalStatus,
} from '@/types/enums';

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  [OrderStatus.PENDING]: '待支付',
  [OrderStatus.PAID]: '已支付',
  [OrderStatus.SHIPPED]: '已发货',
  [OrderStatus.COMPLETED]: '已完成',
  [OrderStatus.CANCELLED]: '已取消',
  [OrderStatus.REFUNDED]: '已退款',
};

export const COMMISSION_STATUS_LABELS: Record<CommissionStatus, string> = {
  [CommissionStatus.PENDING]: '待入账',
  [CommissionStatus.FROZEN]: '冻结中',
  [CommissionStatus.SETTLED]: '已结算',
  [CommissionStatus.WITHDRAWN]: '已提现',
  [CommissionStatus.REFUNDED]: '已退款',
};

export const COMMISSION_TYPE_LABELS: Record<CommissionType, string> = {
  [CommissionType.RETAIL]: '零售利润',
  [CommissionType.DIRECT]: '一级推荐',
  [CommissionType.INDIRECT]: '二级分销',
  [CommissionType.DIFFERENTIAL]: '级差奖金',
  [CommissionType.PAIRING]: '对碰奖金',
  [CommissionType.MANAGEMENT]: '管理奖金',
};

export const WITHDRAWAL_STATUS_LABELS: Record<WithdrawalStatus, string> = {
  [WithdrawalStatus.PENDING]: '待审核',
  [WithdrawalStatus.APPROVED]: '已通过',
  [WithdrawalStatus.REJECTED]: '已驳回',
  [WithdrawalStatus.PAID]: '已打款',
};

export const WITHDRAWAL_METHOD_LABELS: Record<WithdrawalMethod, string> = {
  [WithdrawalMethod.BANK]: '银行卡',
  [WithdrawalMethod.WECHAT]: '微信',
  [WithdrawalMethod.ALIPAY]: '支付宝',
};

export const PRODUCT_CATEGORY_LABELS: Record<ProductCategory, string> = {
  [ProductCategory.PRODUCT]: '产品',
  [ProductCategory.COURSE]: '课程',
};

export const PRODUCT_STATUS_LABELS: Record<ProductStatus, string> = {
  [ProductStatus.ON_SALE]: '上架中',
  [ProductStatus.OFF_SALE]: '已下架',
};

export const USER_ROLE_LABELS: Record<UserRole, string> = {
  [UserRole.MEMBER]: '普通会员',
  [UserRole.DISTRIBUTOR]: '经销商',
  [UserRole.ADMIN]: '管理员',
};

export const USER_STATUS_LABELS: Record<UserStatus, string> = {
  [UserStatus.ACTIVE]: '正常',
  [UserStatus.FROZEN]: '已冻结',
  [UserStatus.BLACKLISTED]: '已拉黑',
};

export const LEVEL_LABELS: Record<Level, string> = {
  [Level.V1]: 'V1 普通会员',
  [Level.V2]: 'V2 经销商',
  [Level.V3]: 'V3 高级经销商',
  [Level.V4]: 'V4 合伙人',
  [Level.V5]: 'V5 联合创始人',
};

export const WALLET_TRANSACTION_TYPE_LABELS: Record<WalletTransactionType, string> = {
  [WalletTransactionType.CREDIT]: '收入',
  [WalletTransactionType.DEBIT]: '支出',
};

export const MESSAGE_TYPE_LABELS: Record<MessageType, string> = {
  [MessageType.ANNOUNCEMENT]: '公告',
  [MessageType.NOTIFICATION]: '通知',
};
