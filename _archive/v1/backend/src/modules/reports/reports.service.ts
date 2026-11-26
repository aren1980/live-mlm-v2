import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, ObjectLiteral, Repository, SelectQueryBuilder } from 'typeorm';
import { Decimal } from 'decimal.js';

import { Order } from '../../entities/order.entity';
import { Commission } from '../../entities/commission.entity';
import { User } from '../../entities/user.entity';
import {
  CommissionStatus,
  CommissionType,
  Level,
  OrderStatus,
} from '../../common/enums';
import { toCsv } from '../../common/utils/csv.util';
import { QueryCommissionReportDto } from './dto/query-reports.dto';
import { QueryOrderReportDto } from './dto/query-reports.dto';
import { QueryPerformanceReportDto } from './dto/query-reports.dto';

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

/** 业绩报表行（按会员聚合）。 */
export interface PerformanceReportRow {
  userId: number;
  username: string;
  level: Level;
  orderCount: number;
  salesAmount: string;
  pv: number;
  commissionAmount: string;
}

/** 分页结果。 */
export interface Paginated<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}

/** 计入销售额的订单状态。 */
const SALES_ORDER_STATUSES = [OrderStatus.PAID, OrderStatus.SHIPPED, OrderStatus.COMPLETED];
/** 计入「已产生佣金」的佣金状态（含冷静期冻结）。 */
const EARNED_COMMISSION_STATUSES = [CommissionStatus.FROZEN, CommissionStatus.SETTLED, CommissionStatus.WITHDRAWN];
/** 默认报表时间窗口（天）。 */
const DEFAULT_RANGE_DAYS = 30;

/** 分组原始行（业绩聚合中间态）。 */
interface PerformanceGroupRow {
  userId: number;
  username: string;
  level: Level;
  orderCount: number;
  salesAmount: string;
  pv: number;
  commissionAmount: string;
}

/**
 * 报表中心服务：订单/佣金/业绩三类报表的查询与 CSV 导出。
 * 时间字段约定：订单按 COALESCE(paid_at, completed_at)、佣金按 settled_at 统计。
 */
@Injectable()
export class ReportsService {
  constructor(
    @InjectRepository(Order) private readonly orderRepo: Repository<Order>,
    @InjectRepository(Commission) private readonly commissionRepo: Repository<Commission>,
    @InjectRepository(User) private readonly userRepo: Repository<User>,
  ) {}

  /** 订单报表（分页 JSON）。 */
  async orderReport(query: QueryOrderReportDto): Promise<Paginated<OrderReportRow>> {
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 20;

    const qb = this.orderRepo
      .createQueryBuilder('o')
      .leftJoinAndSelect('o.user', 'u')
      .leftJoinAndSelect('o.product', 'p');

    this.applyOrderRange(qb, query.from, query.to);
    if (query.status) {
      qb.andWhere('o.status = :status', { status: query.status });
    }

    const [orders, total] = await qb
      .orderBy('o.id', 'DESC')
      .skip((page - 1) * pageSize)
      .take(pageSize)
      .getManyAndCount();

    return { items: orders.map((o) => this.toOrderRow(o)), total, page, pageSize };
  }

  /** 订单报表 CSV。 */
  async orderReportCsv(query: QueryOrderReportDto): Promise<string> {
    const qb = this.orderRepo
      .createQueryBuilder('o')
      .leftJoinAndSelect('o.user', 'u')
      .leftJoinAndSelect('o.product', 'p');

    this.applyOrderRange(qb, query.from, query.to);
    if (query.status) {
      qb.andWhere('o.status = :status', { status: query.status });
    }
    const orders = await qb.orderBy('o.id', 'DESC').getMany();

    const headers = [
      '订单号',
      '用户名',
      '商品',
      '数量',
      '单价',
      '总额',
      'PV',
      '状态',
      '订单时间',
    ];
    const rows = orders.map((o) => [
      o.orderNo,
      o.user?.username ?? '',
      o.product?.name ?? '',
      o.quantity,
      o.unitPrice,
      o.totalAmount,
      o.totalPv,
      o.status,
      (o.paidAt ?? o.completedAt)?.toISOString() ?? '',
    ]);
    return toCsv(headers, rows);
  }

  /** 佣金报表（分页 JSON）。 */
  async commissionReport(query: QueryCommissionReportDto): Promise<Paginated<CommissionReportRow>> {
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 20;

    const qb = this.commissionRepo
      .createQueryBuilder('c')
      .leftJoinAndSelect('c.beneficiary', 'b')
      .leftJoinAndSelect('c.payer', 'p');

    this.applyDateRange(qb, 'c.settled_at', query.from, query.to);
    if (query.type) {
      qb.andWhere('c.type = :type', { type: query.type });
    }
    if (query.status) {
      qb.andWhere('c.status = :status', { status: query.status });
    }

    const [commissions, total] = await qb
      .orderBy('c.id', 'DESC')
      .skip((page - 1) * pageSize)
      .take(pageSize)
      .getManyAndCount();

    return { items: commissions.map((c) => this.toCommissionRow(c)), total, page, pageSize };
  }

  /** 佣金报表 CSV。 */
  async commissionReportCsv(query: QueryCommissionReportDto): Promise<string> {
    const qb = this.commissionRepo
      .createQueryBuilder('c')
      .leftJoinAndSelect('c.beneficiary', 'b')
      .leftJoinAndSelect('c.payer', 'p');

    this.applyDateRange(qb, 'c.settled_at', query.from, query.to);
    if (query.type) {
      qb.andWhere('c.type = :type', { type: query.type });
    }
    if (query.status) {
      qb.andWhere('c.status = :status', { status: query.status });
    }
    const commissions = await qb.orderBy('c.id', 'DESC').getMany();

    const headers = [
      'ID',
      '订单ID',
      '受益人',
      '下单人',
      '类型',
      '金额',
      '比例',
      'PV',
      '层级',
      '状态',
      '结算时间',
    ];
    const rows = commissions.map((c) => [
      c.id,
      c.orderId,
      c.beneficiary?.username ?? '',
      c.payer?.username ?? '',
      c.type,
      c.amount,
      c.rate,
      c.pv,
      c.level,
      c.status,
      c.settledAt?.toISOString() ?? '',
    ]);
    return toCsv(headers, rows);
  }

  /** 业绩报表：按会员聚合销售额/PV/佣金（分页 JSON）。 */
  async performanceReport(query: QueryPerformanceReportDto): Promise<Paginated<PerformanceReportRow>> {
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 20;
    const rows = await this.buildPerformanceRows(query);
    const start = (page - 1) * pageSize;
    return {
      items: rows.slice(start, start + pageSize),
      total: rows.length,
      page,
      pageSize,
    };
  }

  /** 业绩报表 CSV。 */
  async performanceReportCsv(query: QueryPerformanceReportDto): Promise<string> {
    const rows = await this.buildPerformanceRows(query);
    const headers = ['用户ID', '用户名', '职级', '订单数', '销售额', 'PV', '佣金'];
    const data = rows.map((r) => [
      r.userId,
      r.username,
      r.level,
      r.orderCount,
      r.salesAmount,
      r.pv,
      r.commissionAmount,
    ]);
    return toCsv(headers, data);
  }

  /** 聚合订单与佣金分组数据并合并成业绩行（按销售额降序）。 */
  private async buildPerformanceRows(query: QueryPerformanceReportDto): Promise<PerformanceReportRow[]> {
    const orderQb = this.orderRepo
      .createQueryBuilder('o')
      .select('o.user_id', 'userId')
      .addSelect('COUNT(*)::int', 'orderCount')
      .addSelect('COALESCE(SUM(o.total_amount), 0)', 'salesAmount')
      .addSelect('COALESCE(SUM(o.total_pv), 0)', 'pv')
      .where('o.status IN (:...statuses)', { statuses: SALES_ORDER_STATUSES });
    this.applyOrderRange(orderQb, query.from, query.to);
    orderQb.groupBy('o.user_id');

    const commissionQb = this.commissionRepo
      .createQueryBuilder('c')
      .select('c.beneficiary_id', 'userId')
      .addSelect('COALESCE(SUM(c.amount), 0)', 'commissionAmount')
      .where('c.status IN (:...statuses)', { statuses: EARNED_COMMISSION_STATUSES });
    this.applyDateRange(commissionQb, 'c.settled_at', query.from, query.to);
    commissionQb.groupBy('c.beneficiary_id');

    const [orderRows, commissionRows] = await Promise.all([
      orderQb.getRawMany<{ userId: number; orderCount: number | string; salesAmount: string; pv: number | string }>(),
      commissionQb.getRawMany<{ userId: number; commissionAmount: string }>(),
    ]);

    const map = new Map<number, PerformanceGroupRow>();
    for (const row of orderRows) {
      const id = Number(row.userId);
      map.set(id, {
        userId: id,
        username: '',
        level: Level.V1,
        orderCount: Number(row.orderCount ?? 0),
        salesAmount: this.money(row.salesAmount),
        pv: Number(row.pv ?? 0),
        commissionAmount: '0.00',
      });
    }
    for (const row of commissionRows) {
      const id = Number(row.userId);
      const existing = map.get(id);
      if (existing) {
        existing.commissionAmount = this.money(row.commissionAmount);
      } else {
        map.set(id, {
          userId: id,
          username: '',
          level: Level.V1,
          orderCount: 0,
          salesAmount: '0.00',
          pv: 0,
          commissionAmount: this.money(row.commissionAmount),
        });
      }
    }

    const ids = Array.from(map.keys());
    if (ids.length > 0) {
      const users = await this.userRepo.find({ where: { id: In(ids) } });
      for (const user of users) {
        const row = map.get(Number(user.id));
        if (row) {
          row.username = user.username;
          row.level = user.level;
        }
      }
    }

    return Array.from(map.values())
      .map((r) => ({ ...r }))
      .sort((a, b) => new Decimal(b.salesAmount).minus(a.salesAmount).toNumber());
  }

  private applyOrderRange(qb: SelectQueryBuilder<Order>, from?: string, to?: string): void {
    this.applyDateRange(qb, 'COALESCE(o.paid_at, o.completed_at)', from, to);
  }

  /** 为查询构造器追加日期范围条件（inclusive UTC）。 */
  private applyDateRange<T extends ObjectLiteral>(
    qb: SelectQueryBuilder<T>,
    column: string,
    from?: string,
    to?: string,
  ): void {
    if (from) {
      qb.andWhere(`${column} >= :from`, { from: new Date(`${from}T00:00:00.000Z`) });
    }
    if (to) {
      qb.andWhere(`${column} <= :to`, { to: new Date(`${to}T23:59:59.999Z`) });
    }
    if (!from && !to) {
      const start = new Date();
      start.setDate(start.getDate() - DEFAULT_RANGE_DAYS);
      qb.andWhere(`${column} >= :from`, { from: start });
    }
  }

  private toOrderRow(order: Order): OrderReportRow {
    return {
      orderNo: order.orderNo,
      userId: order.userId,
      username: order.user?.username ?? '',
      productId: order.productId,
      productName: order.product?.name ?? '',
      quantity: order.quantity,
      unitPrice: order.unitPrice,
      totalAmount: order.totalAmount,
      totalPv: order.totalPv,
      status: order.status,
      orderTime: (order.paidAt ?? order.completedAt)?.toISOString() ?? null,
    };
  }

  private toCommissionRow(commission: Commission): CommissionReportRow {
    return {
      id: commission.id,
      orderId: commission.orderId,
      beneficiaryId: commission.beneficiaryId,
      beneficiaryUsername: commission.beneficiary?.username ?? '',
      payerId: commission.payerId,
      payerUsername: commission.payer?.username ?? '',
      type: commission.type,
      amount: commission.amount,
      rate: commission.rate,
      pv: commission.pv,
      level: commission.level,
      status: commission.status,
      settledAt: commission.settledAt?.toISOString() ?? null,
    };
  }

  private money(value: string | null | undefined): string {
    if (value === null || value === undefined || value === '') {
      return '0.00';
    }
    return new Decimal(value).toFixed(2);
  }
}
