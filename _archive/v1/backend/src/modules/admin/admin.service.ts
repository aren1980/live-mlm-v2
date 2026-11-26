import { HttpStatus, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Between, FindOptionsWhere, ILike, In, Repository } from 'typeorm';
import { Decimal } from 'decimal.js';

import { User } from '../../entities/user.entity';
import { Wallet } from '../../entities/wallet.entity';
import { Order } from '../../entities/order.entity';
import { Commission } from '../../entities/commission.entity';
import { PromotionRecord } from '../../entities/promotion-record.entity';
import {
  CommissionStatus,
  CommissionType,
  Level,
  OrderStatus,
  UserRole,
  UserStatus,
} from '../../common/enums';
import { BizException } from '../../common/exceptions/business.exception';
import { ErrorCode } from '../../common/constants/error-code.constant';
import { AuditAction, AuditModuleCode } from '../../common/constants/audit-action.constant';
import { AuditService } from '../audit/audit.service';
import {
  MAX_COMMISSION_DEPTH,
  ReferralAncestor,
  ReferralDescendant,
  ReferralService,
  TeamNode,
} from '../referral/referral.service';
import { AdminUserQueryDto } from './dto/admin-user-query.dto';
import { AdminUpdateUserDto } from './dto/admin-update-user.dto';

/** 对外安全的会员信息（含备注，不含密码哈希）。 */
export interface AdminUserItem {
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
  remark: string | null;
  createdAt: Date;
  updatedAt: Date;
}

/** 会员分页结果。 */
export interface PaginatedAdminUsers {
  items: AdminUserItem[];
  total: number;
  page: number;
  pageSize: number;
}

/** 会员详情（含钱包、推荐关系、团队规模）。 */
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

/** 会员团队详情。 */
export interface AdminTeamDetail {
  user: AdminUserItem;
  referrer: AdminUserItem | null;
  ancestors: ReferralAncestor[];
  descendants: ReferralDescendant[];
  teamTree: TeamNode | null;
}

/** 30 天趋势点。 */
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

/** 看板环比指标（rate 为相对上期的增长率，如 0.1234 表示 +12.34%）。 */
export interface GrowthMetric {
  current: string | number;
  previous: string | number;
  rate: number;
}

/** 数据看板分析数据（供图表与环比箭头使用）。 */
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

/** 计入销售额的订单状态。 */
const SALES_ORDER_STATUSES = [OrderStatus.PAID, OrderStatus.SHIPPED, OrderStatus.COMPLETED];
/** 计入「已发放佣金」的佣金状态。 */
const RELEASED_COMMISSION_STATUSES = [CommissionStatus.SETTLED, CommissionStatus.WITHDRAWN];
/** 计入「已产生佣金」的佣金状态（含冷静期冻结）。 */
const EARNED_COMMISSION_STATUSES = [
  CommissionStatus.FROZEN,
  CommissionStatus.SETTLED,
  CommissionStatus.WITHDRAWN,
];
/** 近 30 天趋势窗口大小。 */
const TREND_DAYS = 30;

/**
 * 会员管理 + 数据看板服务（admin 专用）。
 * 仅提供后台运营所需接口，会员端数据访问仍走各自业务模块。
 */
@Injectable()
export class AdminService {
  constructor(
    @InjectRepository(User) private readonly userRepo: Repository<User>,
    @InjectRepository(Wallet) private readonly walletRepo: Repository<Wallet>,
    @InjectRepository(Order) private readonly orderRepo: Repository<Order>,
    @InjectRepository(Commission) private readonly commissionRepo: Repository<Commission>,
    @InjectRepository(PromotionRecord) private readonly promotionRepo: Repository<PromotionRecord>,
    private readonly referralService: ReferralService,
    private readonly auditService: AuditService,
  ) {}

  /** 会员列表：分页 + 用户名/手机号模糊搜索 + 角色/职级/状态筛选。 */
  async list(query: AdminUserQueryDto): Promise<PaginatedAdminUsers> {
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 20;

    const base: FindOptionsWhere<User> = {};
    if (query.role) base.role = query.role;
    if (query.level) base.level = query.level;
    if (query.status) base.status = query.status;

    const where: FindOptionsWhere<User>[] = [];
    if (query.keyword && query.keyword.trim()) {
      const pattern = `%${query.keyword.trim()}%`;
      where.push({ ...base, username: ILike(pattern) });
      where.push({ ...base, phone: ILike(pattern) });
    } else {
      where.push(base);
    }

    const [users, total] = await this.userRepo.findAndCount({
      where,
      order: { id: 'DESC' },
      skip: (page - 1) * pageSize,
      take: pageSize,
    });

    return { items: users.map((u) => this.toAdminUserItem(u)), total, page, pageSize };
  }

  /** 会员详情：基本信息 + 钱包 + 直接推荐人 + 祖先链 + 团队规模。 */
  async detail(id: number): Promise<AdminUserDetail> {
    const user = await this.getUser(id);
    const [wallet, referrer, ancestors, descendants] = await Promise.all([
      this.walletRepo.findOne({ where: { userId: id } }),
      user.referrerId ? this.userRepo.findOne({ where: { id: user.referrerId } }) : Promise.resolve(null),
      this.referralService.getAncestors(id, MAX_COMMISSION_DEPTH),
      this.referralService.getDescendants(id, MAX_COMMISSION_DEPTH),
    ]);

    const directCount = descendants.filter((d) => d.depth === 1).length;

    return {
      user: this.toAdminUserItem(user),
      wallet,
      referrer: referrer ? this.toAdminUserItem(referrer) : null,
      ancestors,
      team: { directCount, teamSize: descendants.length, descendants },
    };
  }

  /** 编辑会员：封禁/解封、手动调整职级（写晋升记录）、备注。 */
  async update(id: number, dto: AdminUpdateUserDto, adminId?: number): Promise<AdminUserItem> {
    const user = await this.getUser(id);
    const fromLevel = user.level;
    const changes: string[] = [];

    if (dto.status !== undefined) {
      user.status = dto.status;
      changes.push(`状态→${dto.status}`);
    }
    if (dto.remark !== undefined) {
      user.remark = dto.remark;
      changes.push('备注');
    }
    if (dto.level !== undefined && dto.level !== user.level) {
      user.level = dto.level;
      changes.push(`职级→${dto.level}`);
      await this.promotionRepo.save(
        this.promotionRepo.create({
          userId: user.id,
          fromLevel,
          toLevel: dto.level,
          reason: '管理员手动调整职级',
          pvAtPromotion: user.pvTotal,
        }),
      );
    }

    const saved = await this.userRepo.save(user);

    if (adminId !== undefined && changes.length > 0) {
      await this.auditService.log({
        adminId,
        action: AuditAction.MEMBER_UPDATE,
        module: AuditModuleCode.ADMIN,
        description: `修改会员 ${user.username}（ID=${user.id}）：${changes.join('、')}`,
      });
    }

    return this.toAdminUserItem(saved);
  }

  /** 某会员的团队/推荐关系。 */
  async team(id: number): Promise<AdminTeamDetail> {
    const user = await this.getUser(id);
    const [referrer, ancestors, descendants, teamTree] = await Promise.all([
      user.referrerId ? this.userRepo.findOne({ where: { id: user.referrerId } }) : Promise.resolve(null),
      this.referralService.getAncestors(id, MAX_COMMISSION_DEPTH),
      this.referralService.getDescendants(id, MAX_COMMISSION_DEPTH),
      this.referralService.getTeamTree(id, 3),
    ]);

    return {
      user: this.toAdminUserItem(user),
      referrer: referrer ? this.toAdminUserItem(referrer) : null,
      ancestors,
      descendants,
      teamTree,
    };
  }

  /** 数据看板聚合统计：会员/订单/销售额/佣金 + 近 30 天趋势。 */
  async dashboardStats(): Promise<DashboardStats> {
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);
    const endOfToday = new Date(startOfToday);
    endOfToday.setDate(endOfToday.getDate() + 1);

    const [totalMembers, totalOrders, todayNewMembers, sales, commissionPaid, pendingCommission, trend] =
      await Promise.all([
        this.userRepo.count({ where: { role: In([UserRole.MEMBER, UserRole.DISTRIBUTOR]) } }),
        this.orderRepo.count(),
        this.userRepo.count({
          where: {
            role: In([UserRole.MEMBER, UserRole.DISTRIBUTOR]),
            createdAt: Between(startOfToday, endOfToday),
          },
        }),
        this.sumOrders(SALES_ORDER_STATUSES),
        this.sumCommissions(RELEASED_COMMISSION_STATUSES),
        this.sumCommissions([CommissionStatus.FROZEN]),
        this.buildTrend(),
      ]);

    return {
      totalMembers,
      totalOrders,
      totalSales: this.normalizeMoney(sales),
      totalCommissionPaid: this.normalizeMoney(commissionPaid),
      pendingCommission: this.normalizeMoney(pendingCommission),
      todayNewMembers,
      trend,
    };
  }

  /** 数据看板分析：图表数据 + 排行榜 + 环比增长率。 */
  async dashboardAnalytics(): Promise<DashboardAnalytics> {
    const [commissionTypeBreakdown, levelDistribution, memberTrend, topSellers, topProducts, growth] =
      await Promise.all([
        this.buildCommissionTypeBreakdown(),
        this.buildLevelDistribution(),
        this.buildMemberTrend(),
        this.buildTopSellers(),
        this.buildTopProducts(),
        this.buildGrowth(),
      ]);

    return {
      commissionTypeBreakdown,
      levelDistribution,
      memberTrend,
      topSellers,
      topProducts,
      growth,
    };
  }

  /** 按状态汇总订单销售额。 */
  private async sumOrders(statuses: OrderStatus[]): Promise<string> {
    const row = await this.orderRepo
      .createQueryBuilder('o')
      .select('COALESCE(SUM(o.total_amount), 0)', 'total')
      .where('o.status IN (:...statuses)', { statuses })
      .getRawOne<{ total: string }>();
    return row?.total ?? '0';
  }

  /** 按状态汇总佣金金额。 */
  private async sumCommissions(statuses: CommissionStatus[]): Promise<string> {
    const row = await this.commissionRepo
      .createQueryBuilder('c')
      .select('COALESCE(SUM(c.amount), 0)', 'total')
      .where('c.status IN (:...statuses)', { statuses })
      .getRawOne<{ total: string }>();
    return row?.total ?? '0';
  }

  /** 生成近 30 天订单/佣金趋势（缺失日期补零）。 */
  private async buildTrend(): Promise<DashboardTrendPoint[]> {
    const dates: string[] = [];
    const now = new Date();
    for (let i = TREND_DAYS - 1; i >= 0; i -= 1) {
      const day = new Date(now);
      day.setDate(day.getDate() - i);
      dates.push(day.toISOString().slice(0, 10));
    }
    const from = `${dates[0]}T00:00:00.000Z`;

    const orderRows = await this.orderRepo
      .createQueryBuilder('o')
      .select("to_char(COALESCE(o.paid_at, o.completed_at), 'YYYY-MM-DD')", 'day')
      .addSelect('COUNT(*)::int', 'cnt')
      .addSelect('COALESCE(SUM(o.total_amount), 0)', 'amt')
      .where('COALESCE(o.paid_at, o.completed_at) >= :from', { from })
      .andWhere('o.status IN (:...statuses)', { statuses: SALES_ORDER_STATUSES })
      .groupBy("to_char(COALESCE(o.paid_at, o.completed_at), 'YYYY-MM-DD')")
      .getRawMany<{ day: string; cnt: number | string; amt: string }>();

    const commissionRows = await this.commissionRepo
      .createQueryBuilder('c')
      .select("to_char(c.settled_at, 'YYYY-MM-DD')", 'day')
      .addSelect('COALESCE(SUM(c.amount), 0)', 'amt')
      .where('c.settled_at >= :from', { from })
      .andWhere('c.status IN (:...statuses)', { statuses: RELEASED_COMMISSION_STATUSES })
      .groupBy("to_char(c.settled_at, 'YYYY-MM-DD')")
      .getRawMany<{ day: string; amt: string }>();

    const orderMap = new Map(orderRows.map((r) => [r.day, r]));
    const commissionMap = new Map(commissionRows.map((r) => [r.day, r]));

    return dates.map((date) => ({
      date,
      orderCount: Number(orderMap.get(date)?.cnt ?? 0),
      orderAmount: this.normalizeMoney(orderMap.get(date)?.amt),
      commissionAmount: this.normalizeMoney(commissionMap.get(date)?.amt),
    }));
  }

  /** 佣金类型占比：全部 6 类佣金各总额（缺失补 0.00）。 */
  private async buildCommissionTypeBreakdown(): Promise<CommissionTypeBreakdownItem[]> {
    const types = Object.values(CommissionType);
    const rows = await this.commissionRepo
      .createQueryBuilder('c')
      .select('c.type', 'type')
      .addSelect('COALESCE(SUM(c.amount), 0)', 'amount')
      .where('c.status IN (:...statuses)', { statuses: EARNED_COMMISSION_STATUSES })
      .groupBy('c.type')
      .getRawMany<{ type: CommissionType; amount: string }>();

    const map = new Map(rows.map((r) => [r.type, r]));
    return types.map((type) => ({ type, amount: this.normalizeMoney(map.get(type)?.amount) }));
  }

  /** 职级分布：V1~V5 各人数（仅会员/经销商）。 */
  private async buildLevelDistribution(): Promise<LevelDistributionItem[]> {
    const levels = Object.values(Level);
    const rows = await this.userRepo
      .createQueryBuilder('u')
      .select('u.level', 'level')
      .addSelect('COUNT(*)::int', 'count')
      .where('u.role IN (:...roles)', { roles: [UserRole.MEMBER, UserRole.DISTRIBUTOR] })
      .groupBy('u.level')
      .getRawMany<{ level: Level; count: number | string }>();

    const map = new Map(rows.map((r) => [r.level, Number(r.count ?? 0)]));
    return levels.map((level) => ({ level, count: map.get(level) ?? 0 }));
  }

  /** 近 30 天每日新增会员（缺失日期补 0）。 */
  private async buildMemberTrend(): Promise<MemberTrendPoint[]> {
    const dates = this.lastNDays(TREND_DAYS);
    const from = `${dates[0]}T00:00:00.000Z`;
    const rows = await this.userRepo
      .createQueryBuilder('u')
      .select("to_char(u.created_at, 'YYYY-MM-DD')", 'day')
      .addSelect('COUNT(*)::int', 'count')
      .where('u.created_at >= :from', { from })
      .andWhere('u.role IN (:...roles)', { roles: [UserRole.MEMBER, UserRole.DISTRIBUTOR] })
      .groupBy("to_char(u.created_at, 'YYYY-MM-DD')")
      .getRawMany<{ day: string; count: number | string }>();

    const map = new Map(rows.map((r) => [r.day, Number(r.count ?? 0)]));
    return dates.map((date) => ({ date, count: map.get(date) ?? 0 }));
  }

  /** 本月销售 TOP10 会员（按销售额降序）。 */
  private async buildTopSellers(): Promise<TopSeller[]> {
    const { start } = this.monthRange(0);
    const rows = await this.orderRepo
      .createQueryBuilder('o')
      .select('o.user_id', 'userId')
      .addSelect('COALESCE(SUM(o.total_amount), 0)', 'salesAmount')
      .innerJoin('o.user', 'u')
      .addSelect('u.username', 'username')
      .addSelect('u.level', 'level')
      .where('COALESCE(o.paid_at, o.completed_at) >= :start', { start })
      .andWhere('o.status IN (:...statuses)', { statuses: SALES_ORDER_STATUSES })
      .groupBy('o.user_id')
      .addGroupBy('u.username')
      .addGroupBy('u.level')
      .orderBy('"salesAmount"', 'DESC')
      .limit(10)
      .getRawMany<{ userId: number | string; username: string; level: Level; salesAmount: string }>();

    return rows.map((r) => ({
      userId: Number(r.userId),
      username: r.username,
      level: r.level,
      salesAmount: this.normalizeMoney(r.salesAmount),
    }));
  }

  /** 本月热销商品 TOP10（按销售额降序，含销量）。 */
  private async buildTopProducts(): Promise<TopProduct[]> {
    const { start } = this.monthRange(0);
    const rows = await this.orderRepo
      .createQueryBuilder('o')
      .select('o.product_id', 'productId')
      .addSelect('COALESCE(SUM(o.quantity), 0)', 'quantity')
      .addSelect('COALESCE(SUM(o.total_amount), 0)', 'salesAmount')
      .innerJoin('o.product', 'p')
      .addSelect('p.name', 'name')
      .where('COALESCE(o.paid_at, o.completed_at) >= :start', { start })
      .andWhere('o.status IN (:...statuses)', { statuses: SALES_ORDER_STATUSES })
      .groupBy('o.product_id')
      .addGroupBy('p.name')
      .orderBy('"salesAmount"', 'DESC')
      .limit(10)
      .getRawMany<{ productId: number | string; name: string; quantity: number | string; salesAmount: string }>();

    return rows.map((r) => ({
      productId: Number(r.productId),
      name: r.name,
      quantity: Number(r.quantity ?? 0),
      salesAmount: this.normalizeMoney(r.salesAmount),
    }));
  }

  /** 环比增长率：会员/订单/销售额/佣金按月、今日新增按日、待发放按日（结算释放近似）。 */
  private async buildGrowth(): Promise<DashboardAnalytics['growth']> {
    const thisMonth = this.monthRange(0);
    const lastMonth = this.monthRange(-1);
    const today = this.dayRange(0);
    const yesterday = this.dayRange(-1);

    const [
      membersCurrent,
      membersPrevious,
      ordersCurrent,
      ordersPrevious,
      salesCurrent,
      salesPrevious,
      commissionCurrent,
      commissionPrevious,
      todayNew,
      yesterdayNew,
    ] = await Promise.all([
      this.countNewMembers(thisMonth),
      this.countNewMembers(lastMonth),
      this.countOrders(thisMonth),
      this.countOrders(lastMonth),
      this.sumOrdersBetween(thisMonth),
      this.sumOrdersBetween(lastMonth),
      this.sumCommissionsBetween(thisMonth),
      this.sumCommissionsBetween(lastMonth),
      this.countNewMembers(today),
      this.countNewMembers(yesterday),
    ]);

    // 待发放 = 当前冻结中佣金；因冻结记录无创建时间戳，环比按「昨日冻结 ≈ 今日冻结 + 今日已结算释放」近似。
    const pendingCurrent = await this.sumCommissions([CommissionStatus.FROZEN]);
    const pendingPrevious = await this.pendingYesterday(pendingCurrent);

    return {
      members: {
        current: membersCurrent,
        previous: membersPrevious,
        rate: this.growthRate(membersCurrent, membersPrevious),
      },
      orders: {
        current: ordersCurrent,
        previous: ordersPrevious,
        rate: this.growthRate(ordersCurrent, ordersPrevious),
      },
      sales: {
        current: salesCurrent,
        previous: salesPrevious,
        rate: this.moneyGrowthRate(salesCurrent, salesPrevious),
      },
      commission: {
        current: commissionCurrent,
        previous: commissionPrevious,
        rate: this.moneyGrowthRate(commissionCurrent, commissionPrevious),
      },
      pendingCommission: {
        current: pendingCurrent,
        previous: pendingPrevious,
        rate: this.moneyGrowthRate(pendingCurrent, pendingPrevious),
      },
      todayNewMembers: {
        current: todayNew,
        previous: yesterdayNew,
        rate: this.growthRate(todayNew, yesterdayNew),
      },
    };
  }

  /** 统计某时间窗口内新增会员数（仅会员/经销商）。 */
  private async countNewMembers(range: { start: Date; end: Date }): Promise<number> {
    return this.userRepo.count({
      where: {
        role: In([UserRole.MEMBER, UserRole.DISTRIBUTOR]),
        createdAt: Between(range.start, range.end),
      },
    });
  }

  /** 统计某时间窗口内成交订单数（按支付/完成时间，仅计入销售额状态）。 */
  private async countOrders(range: { start: Date; end: Date }): Promise<number> {
    const row = await this.orderRepo
      .createQueryBuilder('o')
      .select('COUNT(*)::int', 'cnt')
      .where('COALESCE(o.paid_at, o.completed_at) >= :start AND COALESCE(o.paid_at, o.completed_at) < :end', {
        start: range.start,
        end: range.end,
      })
      .andWhere('o.status IN (:...statuses)', { statuses: SALES_ORDER_STATUSES })
      .getRawOne<{ cnt: number | string }>();
    return Number(row?.cnt ?? 0);
  }

  /** 某时间窗口内销售额汇总。 */
  private async sumOrdersBetween(range: { start: Date; end: Date }): Promise<string> {
    const row = await this.orderRepo
      .createQueryBuilder('o')
      .select('COALESCE(SUM(o.total_amount), 0)', 'total')
      .where('COALESCE(o.paid_at, o.completed_at) >= :start AND COALESCE(o.paid_at, o.completed_at) < :end', {
        start: range.start,
        end: range.end,
      })
      .andWhere('o.status IN (:...statuses)', { statuses: SALES_ORDER_STATUSES })
      .getRawOne<{ total: string }>();
    return row?.total ?? '0';
  }

  /** 某时间窗口内已发放佣金汇总（settled/withdrawn）。 */
  private async sumCommissionsBetween(range: { start: Date; end: Date }): Promise<string> {
    const row = await this.commissionRepo
      .createQueryBuilder('c')
      .select('COALESCE(SUM(c.amount), 0)', 'total')
      .where('c.settled_at >= :start AND c.settled_at < :end', { start: range.start, end: range.end })
      .andWhere('c.status IN (:...statuses)', { statuses: RELEASED_COMMISSION_STATUSES })
      .getRawOne<{ total: string }>();
    return row?.total ?? '0';
  }

  /** 昨日待发放余额近似值 = 今日冻结余额 + 今日已结算释放金额。 */
  private async pendingYesterday(pendingNow: string): Promise<string> {
    const today = this.dayRange(0);
    const row = await this.commissionRepo
      .createQueryBuilder('c')
      .select('COALESCE(SUM(c.amount), 0)', 'total')
      .where('c.settled_at >= :start AND c.settled_at < :end', { start: today.start, end: today.end })
      .andWhere('c.status IN (:...statuses)', { statuses: RELEASED_COMMISSION_STATUSES })
      .getRawOne<{ total: string }>();

    const settledToday = new Decimal(this.normalizeMoney(row?.total));
    return new Decimal(this.normalizeMoney(pendingNow)).plus(settledToday).toFixed(2);
  }

  /** 本月/上月窗口（UTC 起止，左闭右开）。 */
  private monthRange(offsetMonths: number): { start: Date; end: Date } {
    const now = new Date();
    const year = now.getUTCFullYear();
    const month = now.getUTCMonth() + offsetMonths;
    return {
      start: new Date(Date.UTC(year, month, 1)),
      end: new Date(Date.UTC(year, month + 1, 1)),
    };
  }

  /** 今日/昨日窗口（UTC 起止，左闭右开）。 */
  private dayRange(offsetDays: number): { start: Date; end: Date } {
    const now = new Date();
    const y = now.getUTCFullYear();
    const m = now.getUTCMonth();
    const d = now.getUTCDate() + offsetDays;
    return {
      start: new Date(Date.UTC(y, m, d)),
      end: new Date(Date.UTC(y, m, d + 1)),
    };
  }

  /** 生成近 N 天的日期字符串（YYYY-MM-DD，含今天）。 */
  private lastNDays(days: number): string[] {
    const dates: string[] = [];
    const now = new Date();
    for (let i = days - 1; i >= 0; i -= 1) {
      const day = new Date(now);
      day.setDate(day.getDate() - i);
      dates.push(day.toISOString().slice(0, 10));
    }
    return dates;
  }

  /** 数量环比增长率（上期为 0 时：本期 >0 → 1，否则 0）。 */
  private growthRate(current: number, previous: number): number {
    if (previous === 0) {
      return current === 0 ? 0 : 1;
    }
    return Number(((current - previous) / previous).toFixed(4));
  }

  /** 金额环比增长率（decimal.js 计算，避免浮点误差）。 */
  private moneyGrowthRate(current: string, previous: string): number {
    const cur = new Decimal(this.normalizeMoney(current));
    const prev = new Decimal(this.normalizeMoney(previous));
    if (prev.isZero()) {
      return cur.isZero() ? 0 : 1;
    }
    return cur.minus(prev).div(prev).toDecimalPlaces(4).toNumber();
  }

  private async getUser(id: number): Promise<User> {
    const user = await this.userRepo.findOne({ where: { id } });
    if (!user) {
      throw new BizException('用户不存在', ErrorCode.USER_NOT_FOUND, HttpStatus.NOT_FOUND);
    }
    return user;
  }

  /** 将金额汇总结果规范化为两位小数字符串。 */
  private normalizeMoney(value: string | null | undefined): string {
    if (value === null || value === undefined || value === '') {
      return '0.00';
    }
    return new Decimal(value).toFixed(2);
  }

  private toAdminUserItem(user: User): AdminUserItem {
    return {
      id: user.id,
      username: user.username,
      phone: user.phone,
      email: user.email,
      role: user.role,
      referralCode: user.referralCode,
      referrerId: user.referrerId,
      level: user.level,
      pvTotal: user.pvTotal,
      status: user.status,
      remark: user.remark ?? null,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
    };
  }
}
