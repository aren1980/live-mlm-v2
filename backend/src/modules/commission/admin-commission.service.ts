import { HttpStatus, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, FindOptionsWhere, Repository } from 'typeorm';
import { Decimal } from 'decimal.js';

import { Commission } from '../../entities/commission.entity';
import { Wallet } from '../../entities/wallet.entity';
import { CommissionStatus, CommissionType } from '../../common/enums';
import { BizException } from '../../common/exceptions/business.exception';
import { ErrorCode } from '../../common/constants/error-code.constant';
import { User } from '../../entities/user.entity';
import { AdminQueryCommissionDto } from './dto/admin-query-commission.dto';

/** 佣金关联人安全信息（不含密码等敏感字段）。 */
export interface CommissionRef {
  id: number;
  username: string;
  referralCode: string;
  level: string;
}

/** 佣金列表项（含受益人与下单人基础信息，脱敏后不含关系实体）。 */
export interface AdminCommissionItem
  extends Omit<Commission, 'beneficiary' | 'payer' | 'order'> {
  beneficiary?: CommissionRef;
  payer?: CommissionRef;
}

/** 佣金分页结果（含受益人与下单人基础信息）。 */
export interface PaginatedAdminCommissions {
  items: AdminCommissionItem[];
  total: number;
  page: number;
  pageSize: number;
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

interface StatusRawRow {
  status: CommissionStatus;
  cnt: number | string;
  amt: string;
}

interface TypeRawRow {
  type: CommissionType;
  cnt: number | string;
  amt: string;
}

/**
 * 佣金发放管理服务（admin 专用）：全部佣金列表、汇总统计、手动解冻单条冻结佣金。
 * 与会员端的 CommissionService 解耦，避免改动既有查询契约。
 */
@Injectable()
export class AdminCommissionService {
  constructor(
    @InjectRepository(Commission) private readonly commissionRepo: Repository<Commission>,
    @InjectRepository(Wallet) private readonly walletRepo: Repository<Wallet>,
    private readonly dataSource: DataSource,
  ) {}

  /** 全部佣金列表（admin），支持 status/type/beneficiaryId 筛选 + 分页。 */
  async list(query: AdminQueryCommissionDto): Promise<PaginatedAdminCommissions> {
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 20;

    const where: FindOptionsWhere<Commission> = {};
    if (query.status) where.status = query.status;
    if (query.type) where.type = query.type;
    if (query.beneficiaryId) where.beneficiaryId = query.beneficiaryId;

    const [items, total] = await this.commissionRepo.findAndCount({
      where,
      relations: { beneficiary: true, payer: true },
      order: { id: 'DESC' },
      skip: (page - 1) * pageSize,
      take: pageSize,
    });

    return {
      items: items.map((c) => ({
        ...c,
        beneficiary: c.beneficiary ? this.toRef(c.beneficiary) : undefined,
        payer: c.payer ? this.toRef(c.payer) : undefined,
      })),
      total,
      page,
      pageSize,
    };
  }

  /** 佣金汇总：总发放/待发放/冻结中/已退款 + 按状态与类型分组。 */
  async stats(): Promise<CommissionStats> {
    const [statusRows, typeRows] = await Promise.all([
      this.commissionRepo
        .createQueryBuilder('c')
        .select('c.status', 'status')
        .addSelect('COUNT(*)::int', 'cnt')
        .addSelect('COALESCE(SUM(c.amount), 0)', 'amt')
        .groupBy('c.status')
        .getRawMany<StatusRawRow>(),
      this.commissionRepo
        .createQueryBuilder('c')
        .select('c.type', 'type')
        .addSelect('COUNT(*)::int', 'cnt')
        .addSelect('COALESCE(SUM(c.amount), 0)', 'amt')
        .groupBy('c.type')
        .getRawMany<TypeRawRow>(),
    ]);

    const byStatus: CommissionStatusStat[] = statusRows.map((r) => ({
      status: r.status,
      count: Number(r.cnt ?? 0),
      amount: this.money(r.amt),
    }));
    const byType: CommissionTypeStat[] = typeRows.map((r) => ({
      type: r.type,
      count: Number(r.cnt ?? 0),
      amount: this.money(r.amt),
    }));

    const released = this.sumOfStatus(byStatus, [CommissionStatus.SETTLED, CommissionStatus.WITHDRAWN]);
    const frozen = this.sumOfStatus(byStatus, [CommissionStatus.FROZEN]);
    const pending = this.sumOfStatus(byStatus, [CommissionStatus.PENDING]);
    const refunded = this.sumOfStatus(byStatus, [CommissionStatus.REFUNDED]);

    return {
      totalReleased: released,
      totalFrozen: frozen,
      totalPending: pending,
      totalRefunded: refunded,
      byStatus,
      byType,
    };
  }

  /** 手动解冻单条冻结佣金（提前发放）：frozen → settled，钱包 frozen_balance → balance。 */
  async release(id: number): Promise<Commission> {
    return this.dataSource.transaction(async (manager) => {
      const commissionRepo = manager.getRepository(Commission);
      const walletRepo = manager.getRepository(Wallet);

      const commission = await commissionRepo.findOne({ where: { id } });
      if (!commission) {
        throw new BizException('佣金记录不存在', ErrorCode.COMMISSION_NOT_FOUND, HttpStatus.NOT_FOUND);
      }
      if (commission.status !== CommissionStatus.FROZEN) {
        throw new BizException('仅冻结中的佣金可手动解冻', ErrorCode.COMMISSION_STATUS_FORBIDDEN);
      }

      commission.status = CommissionStatus.SETTLED;
      await commissionRepo.save(commission);

      const wallet = await walletRepo.findOne({
        where: { userId: commission.beneficiaryId },
        lock: { mode: 'pessimistic_write' },
      });
      if (wallet) {
        wallet.frozenBalance = new Decimal(wallet.frozenBalance).minus(commission.amount).toFixed(2);
        wallet.balance = new Decimal(wallet.balance).plus(commission.amount).toFixed(2);
        await walletRepo.save(wallet);
      }

      return commission;
    });
  }

  private toRef(user: User): CommissionRef {
    return { id: user.id, username: user.username, referralCode: user.referralCode, level: user.level };
  }

  private sumOfStatus(rows: CommissionStatusStat[], statuses: CommissionStatus[]): string {
    const total = rows
      .filter((r) => statuses.includes(r.status))
      .reduce((sum, r) => new Decimal(sum).plus(r.amount), new Decimal(0));
    return total.toFixed(2);
  }

  private money(value: string | null | undefined): string {
    if (value === null || value === undefined || value === '') {
      return '0.00';
    }
    return new Decimal(value).toFixed(2);
  }
}
