/**
 * 与后端 src/entities 对齐的数据实体类型。
 * 约定：金额 numeric(12,2) → string；比例 numeric(5,4) → string；PV → number；
 * 时间 timestamptz → ISO 8601 string；ID → number。
 */
import type {
  CommissionStatus,
  CommissionType,
  Level,
  MessageType,
  OrderStatus,
  ProductCategory,
  ProductStatus,
  SettlementStatus,
  TicketPriority,
  TicketStatus,
  UserRole,
  UserStatus,
  WalletTransactionType,
  WithdrawalMethod,
  WithdrawalStatus,
} from './enums';

/** 用户/会员。 */
export interface User {
  id: number;
  username: string;
  phone: string | null;
  email: string | null;
  role: UserRole;
  referralCode: string;
  referrerId: number | null;
  level: Level;
  pvTotal: number;
  status: UserStatus;
  createdAt: string;
  updatedAt: string;
}

/** 层级闭包表记录。 */
export interface ReferralPath {
  id: number;
  ancestorId: number;
  descendantId: number;
  depth: number;
}

/** 商品（产品/课程统一）。 */
export interface Product {
  id: number;
  name: string;
  category: ProductCategory;
  price: string;
  costPrice: string;
  pv: number;
  status: ProductStatus;
  coverImage: string | null;
  images: string[];
  description: string | null;
  sort: number;
  isCommissionEnabled: boolean;
  purchaseLimit: number;
  createdAt: string;
  updatedAt: string;
}

/** 职级佣金比例配置。 */
export interface CommissionConfig {
  id: number;
  level: Level;
  name: string;
  directRate: string;
  indirectRate: string;
  pvRequirement: number;
  enabled: boolean;
}

/** 奖金开关与规则参数。 */
export interface BonusConfig {
  id: number;
  code: string;
  enabled: boolean;
  params: Record<string, unknown> | null;
}

/** 订单。 */
export interface Order {
  id: number;
  orderNo: string;
  userId: number;
  productId: number;
  quantity: number;
  unitPrice: string;
  totalAmount: string;
  totalPv: number;
  status: OrderStatus;
  paidAt: string | null;
  completedAt: string | null;
}

/** 佣金记录。 */
export interface Commission {
  id: number;
  orderId: number;
  beneficiaryId: number;
  payerId: number;
  type: CommissionType;
  amount: string;
  rate: string;
  pv: number;
  level: number;
  status: CommissionStatus;
  settledAt: string | null;
}

/** 佣金钱包。 */
export interface Wallet {
  userId: number;
  balance: string;
  frozenBalance: string;
  totalEarned: string;
  totalWithdrawn: string;
}

/** 提现记录。 */
export interface Withdrawal {
  id: number;
  userId: number;
  amount: string;
  balanceBefore: string | null;
  balanceAfter: string | null;
  method: WithdrawalMethod;
  accountInfo: string | null;
  status: WithdrawalStatus;
  reviewedBy: number | null;
  createdAt: string;
  reviewedAt: string | null;
}

/** 职级晋升记录。 */
export interface PromotionRecord {
  id: number;
  userId: number;
  fromLevel: Level;
  toLevel: Level;
  reason: string | null;
  pvAtPromotion: number | null;
  createdAt: string;
}

/** 结算任务。 */
export interface SettlementTask {
  id: number;
  orderId: number;
  status: SettlementStatus;
  payload: Record<string, unknown> | null;
  createdAt: string;
  finishedAt: string | null;
}

/** 风控黑名单。 */
export interface RiskBlacklist {
  id: number;
  userId: number;
  reason: string | null;
  createdBy: number | null;
  createdAt: string;
}

/** 对外暴露的安全用户信息（不含密码哈希，与 AuthService.SafeUser 对齐）。 */
export interface SafeUser {
  id: number;
  username: string;
  phone: string | null;
  email: string | null;
  role: UserRole;
  referralCode: string;
  level: Level;
  /** 个人累计有效 PV（仅考核，不可提现）。 */
  pvTotal: number;
  status: UserStatus;
  referrerId: number | null;
  createdAt: string;
}

/** 团队树节点（ReferralService.getTeamTree 返回）。 */
export interface TeamNode {
  userId: number;
  username: string;
  referralCode: string;
  level: Level;
  depth: number;
  children: TeamNode[];
}

/** 祖先信息。 */
export interface ReferralAncestor {
  ancestorId: number;
  depth: number;
  level: Level;
  referralCode: string;
  username: string;
}

/** 后代信息。 */
export interface ReferralDescendant {
  descendantId: number;
  depth: number;
  level: Level;
  referralCode: string;
  username: string;
}

/** 邀请码校验结果。 */
export interface ReferralCodeCheck {
  valid: boolean;
  referrer: { id: number; username: string; referralCode: string } | null;
}

/** 提现申请结果（含手续费与实到金额）。 */
export interface WithdrawalApplyResult {
  withdrawal: Withdrawal;
  fee: string;
  netAmount: string;
}

/** 管理员会员列表项（含备注）。 */
export interface AdminUserItem extends SafeUser {
  remark: string | null;
  updatedAt: string;
}

/** 会员详情（admin）。 */
export interface AdminUserDetail {
  user: AdminUserItem;
  wallet: Wallet | null;
  referrer: AdminUserItem | null;
  ancestors: ReferralAncestor[];
  team: {
    directCount: number;
    teamSize: number;
    descendants: ReferralDescendant[];
  };
}

/** 会员团队详情（admin）。 */
export interface AdminTeamDetail {
  user: AdminUserItem;
  referrer: AdminUserItem | null;
  ancestors: ReferralAncestor[];
  descendants: ReferralDescendant[];
  teamTree: TeamNode | null;
}

/** 数据看板趋势点。 */
export interface DashboardTrendPoint {
  date: string;
  orderCount: number;
  orderAmount: string;
  commissionAmount: string;
}

/** 数据看板聚合统计。 */
export interface DashboardStats {
  totalMembers: number;
  totalOrders: number;
  totalSales: string;
  totalCommissionPaid: string;
  pendingCommission: string;
  todayNewMembers: number;
  trend: DashboardTrendPoint[];
}

/** 佣金类型占比项。 */
export interface CommissionTypeBreakdownItem {
  type: CommissionType;
  amount: string;
}

/** 职级分布项。 */
export interface LevelDistributionItem {
  level: Level;
  count: number;
}

/** 会员增长趋势点。 */
export interface MemberTrendPoint {
  date: string;
  count: number;
}

/** 本月销售 TOP 会员。 */
export interface TopSeller {
  userId: number;
  username: string;
  level: Level;
  salesAmount: string;
}

/** 热销商品 TOP。 */
export interface TopProduct {
  productId: number;
  name: string;
  quantity: number;
  salesAmount: string;
}

/** 看板环比指标（rate 为增长率，如 0.1234 表示 +12.34%）。 */
export interface GrowthMetric {
  current: string | number;
  previous: string | number;
  rate: number;
}

/** 数据看板分析数据。 */
export interface DashboardAnalytics {
  commissionTypeBreakdown: CommissionTypeBreakdownItem[];
  levelDistribution: LevelDistributionItem[];
  memberTrend: MemberTrendPoint[];
  topSellers: TopSeller[];
  topProducts: TopProduct[];
  growth: {
    members: GrowthMetric;
    orders: GrowthMetric;
    sales: GrowthMetric;
    commission: GrowthMetric;
    pendingCommission: GrowthMetric;
    todayNewMembers: GrowthMetric;
  };
}

/** 订单报表行。 */
export interface OrderReportRow {
  orderNo: string;
  userId: number;
  username: string;
  productId: number;
  productName: string;
  quantity: number;
  unitPrice: string;
  totalAmount: string;
  totalPv: number;
  status: OrderStatus;
  orderTime: string | null;
}

/** 佣金报表行。 */
export interface CommissionReportRow {
  id: number;
  orderId: number;
  beneficiaryId: number;
  beneficiaryUsername: string;
  payerId: number;
  payerUsername: string;
  type: CommissionType;
  amount: string;
  rate: string;
  pv: number;
  level: number;
  status: CommissionStatus;
  settledAt: string | null;
}

/** 业绩报表行。 */
export interface PerformanceReportRow {
  userId: number;
  username: string;
  level: Level;
  orderCount: number;
  salesAmount: string;
  pv: number;
  commissionAmount: string;
}

/** 佣金按状态汇总。 */
export interface CommissionStatusStat {
  status: CommissionStatus;
  count: number;
  amount: string;
}

/** 佣金按类型汇总。 */
export interface CommissionTypeStat {
  type: CommissionType;
  count: number;
  amount: string;
}

/** 佣金汇总统计。 */
export interface CommissionStats {
  totalReleased: string;
  totalFrozen: string;
  totalPending: string;
  totalRefunded: string;
  byStatus: CommissionStatusStat[];
  byType: CommissionTypeStat[];
}

/** 佣金管理列表项（含受益人与下单人基础信息）。 */
export interface AdminCommissionItem extends Commission {
  beneficiary?: { id: number; username: string; referralCode: string; level: Level };
  payer?: { id: number; username: string; referralCode: string; level: Level };
}

/** 系统全部配置。 */
export interface SystemConfigs {
  commissionConfigs: CommissionConfig[];
  bonusConfigs: BonusConfig[];
}

/** 钱包流水。 */
export interface WalletTransaction {
  id: number;
  userId: number;
  type: WalletTransactionType;
  amount: string;
  balanceAfter: string;
  reason: string;
  refType: string | null;
  refId: number | null;
  createdAt: string;
}

/** 消息/公告。 */
export interface Message {
  id: number;
  userId: number | null;
  type: MessageType;
  title: string;
  content: string;
  isRead: boolean;
  createdAt: string;
}

/** 会员消息分页结果（含未读数）。 */
export interface MessagePage {
  items: Message[];
  total: number;
  page: number;
  pageSize: number;
  unreadCount: number;
}

/** 网络管理树节点（admin）。 */
export interface NetworkTreeNode {
  id: number;
  username: string;
  referralCode: string;
  level: Level;
  pvTotal: number;
  depth: number;
  directCount: number;
  teamSize: number;
  children: NetworkTreeNode[];
}

/** 网络管理下级列表项。 */
export interface NetworkMemberItem {
  userId: number;
  username: string;
  phone: string | null;
  referralCode: string;
  level: Level;
  pvTotal: number;
  status: UserStatus;
  depth: number;
}

/** 网络管理会员搜索项。 */
export interface NetworkSearchItem {
  id: number;
  username: string;
  phone: string | null;
  referralCode: string;
  level: Level;
  pvTotal: number;
  status: UserStatus;
}

/** 网络统计。 */
export interface NetworkStats {
  totalMembers: number;
  activeMembers: number;
  maxDepth: number;
  levelDistribution: { level: Level; count: number }[];
}

/** 单个商品销售统计。 */
export interface ProductSalesStat {
  productId: number;
  name: string;
  category: ProductCategory;
  status: ProductStatus;
  price: string;
  pv: number;
  salesCount: number;
  salesAmount: string;
  totalPv: number;
}

/** 商品销售统计聚合结果。 */
export interface ProductSalesStats {
  items: ProductSalesStat[];
  summary: {
    productCount: number;
    totalSalesCount: number;
    totalSalesAmount: string;
    totalPv: number;
  };
}

/** 管理后台操作日志。 */
export interface AuditLog {
  id: number;
  adminId: number;
  adminName: string | null;
  action: string;
  module: string;
  description: string;
  ip: string | null;
  createdAt: string;
}

/** 管理员账号（复用 users 表 role=admin）。 */
export interface AdminAccountItem {
  id: number;
  username: string;
  phone: string | null;
  email: string | null;
  referralCode: string;
  status: UserStatus;
  createdAt: string;
  updatedAt: string;
}

/** 客服工单。 */
export interface Ticket {
  id: number;
  userId: number;
  subject: string;
  content: string;
  status: TicketStatus;
  priority: TicketPriority;
  createdAt: string;
  updatedAt: string;
  closedAt: string | null;
}

/** 工单回复。 */
export interface TicketReply {
  id: number;
  ticketId: number;
  replierId: number;
  replierRole: UserRole;
  content: string;
  createdAt: string;
}

/** 工单详情（含回复列表）。 */
export interface TicketDetail {
  ticket: Ticket;
  replies: TicketReply[];
}
