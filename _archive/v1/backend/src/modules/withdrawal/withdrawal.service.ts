import { HttpStatus, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, EntityManager, FindOptionsWhere, Repository } from 'typeorm';
import { Decimal } from 'decimal.js';

import { Wallet } from '../../entities/wallet.entity';
import { WalletTransaction } from '../../entities/wallet-transaction.entity';
import { Withdrawal } from '../../entities/withdrawal.entity';
import { BonusConfig } from '../../entities/bonus-config.entity';
import { UserRole, WalletTransactionType, WithdrawalStatus } from '../../common/enums';
import { BizException } from '../../common/exceptions/business.exception';
import { ErrorCode } from '../../common/constants/error-code.constant';
import { AuditAction, AuditModuleCode } from '../../common/constants/audit-action.constant';
import { AuditService } from '../audit/audit.service';
import { ApplyWithdrawalDto } from './dto/apply-withdrawal.dto';
import { QueryWithdrawalDto } from './dto/query-withdrawal.dto';

/** 提现参数配置编码（存于 bonus_configs，params.minAmount/feeRate/autoApprove）。 */
export const WITHDRAWAL_CONFIG_CODE = 'withdrawal';

/** 提现参数。 */
export interface WithdrawalConfig {
  minAmount: Decimal;
  feeRate: Decimal;
  autoApprove: boolean;
}

/** 提现申请结果（含手续费与实到金额）。 */
export interface WithdrawalApplyResult {
  withdrawal: Withdrawal;
  /** 手续费 = 提现金额 × feeRate。 */
  fee: string;
  /** 实到金额 = 提现金额 − 手续费。 */
  netAmount: string;
}

/** 提现分页结果。 */
export interface PaginatedWithdrawals {
  items: Withdrawal[];
  total: number;
  page: number;
  pageSize: number;
}

/**
 * 提现服务：申请（行级锁扣 balance）、审核（approve/reject）、打款（paid）。
 * 提现参数（最低提现额、手续费率、自动/人工审核）从 bonus_configs(code=withdrawal) 读取。
 */
@Injectable()
export class WithdrawalService {
  constructor(
    private readonly dataSource: DataSource,
    @InjectRepository(Withdrawal) private readonly withdrawalRepo: Repository<Withdrawal>,
    @InjectRepository(BonusConfig) private readonly bonusConfigRepo: Repository<BonusConfig>,
    private readonly auditService: AuditService,
  ) {}

  /** 申请提现：行级锁扣减可提现余额，创建提现记录（自动审核则直接 approved）。 */
  async apply(userId: number, dto: ApplyWithdrawalDto): Promise<WithdrawalApplyResult> {
    const amount = new Decimal(dto.amount);
    const config = await this.getWithdrawalConfig();

    if (!amount.gt(0)) {
      throw new BizException('提现金额必须大于 0', ErrorCode.WITHDRAWAL_BELOW_MIN);
    }
    if (amount.lt(config.minAmount)) {
      throw new BizException(`提现金额不能低于 ${config.minAmount.toFixed(2)}`, ErrorCode.WITHDRAWAL_BELOW_MIN);
    }

    const fee = amount.mul(config.feeRate).toFixed(2);
    const netAmount = amount.minus(fee).toFixed(2);

    const withdrawal = await this.dataSource.transaction(async (manager) => {
      const wallet = await this.lockWallet(manager, userId);
      const balance = new Decimal(wallet.balance);
      if (balance.lt(amount)) {
        throw new BizException('余额不足', ErrorCode.INSUFFICIENT_BALANCE);
      }

      const before = balance.toFixed(2);
      const after = balance.minus(amount).toFixed(2);
      wallet.balance = after;
      await manager.getRepository(Wallet).save(wallet);

      const withdrawalRepo = manager.getRepository(Withdrawal);
      const withdrawal = await withdrawalRepo.save(
        withdrawalRepo.create({
          userId,
          amount: amount.toFixed(2),
          balanceBefore: before,
          balanceAfter: after,
          method: dto.method,
          accountInfo: dto.accountInfo ?? null,
          status: config.autoApprove ? WithdrawalStatus.APPROVED : WithdrawalStatus.PENDING,
        }),
      );

      // 记录钱包流水：提现申请扣款（debit）。
      const transactionRepo = manager.getRepository(WalletTransaction);
      await transactionRepo.save(
        transactionRepo.create({
          userId,
          type: WalletTransactionType.DEBIT,
          amount: amount.toFixed(2),
          balanceAfter: after,
          reason: '提现申请扣款',
          refType: 'withdrawal',
          refId: withdrawal.id,
        }),
      );

      return withdrawal;
    });

    return { withdrawal, fee, netAmount };
  }

  /** 审核通过。 */
  async approve(withdrawalId: number, adminId: number): Promise<Withdrawal> {
    const withdrawal = await this.review(withdrawalId, adminId, WithdrawalStatus.APPROVED);
    await this.auditService.log({
      adminId,
      action: AuditAction.WITHDRAWAL_APPROVE,
      module: AuditModuleCode.WITHDRAWAL,
      description: `提现审核通过：记录 ID=${withdrawalId}`,
    });
    return withdrawal;
  }

  /** 审核驳回：退回已扣减余额。 */
  async reject(withdrawalId: number, adminId: number): Promise<Withdrawal> {
    const withdrawal = await this.review(withdrawalId, adminId, WithdrawalStatus.REJECTED);
    await this.auditService.log({
      adminId,
      action: AuditAction.WITHDRAWAL_REJECT,
      module: AuditModuleCode.WITHDRAWAL,
      description: `提现审核驳回：记录 ID=${withdrawalId}`,
    });
    return withdrawal;
  }

  /** 打款：approved → paid，累计已提现。 */
  async paid(withdrawalId: number, adminId: number): Promise<Withdrawal> {
    const withdrawal = await this.dataSource.transaction(async (manager) => {
      const withdrawalRepo = manager.getRepository(Withdrawal);
      const record = await withdrawalRepo.findOne({ where: { id: withdrawalId } });
      if (!record) {
        throw new BizException('提现记录不存在', ErrorCode.WITHDRAWAL_NOT_FOUND, HttpStatus.NOT_FOUND);
      }
      if (record.status !== WithdrawalStatus.APPROVED) {
        throw new BizException('仅审核通过的记录可打款', ErrorCode.WITHDRAWAL_STATUS_FORBIDDEN);
      }

      const wallet = await this.lockWallet(manager, record.userId);
      wallet.totalWithdrawn = new Decimal(wallet.totalWithdrawn).plus(record.amount).toFixed(2);
      await manager.getRepository(Wallet).save(wallet);

      record.status = WithdrawalStatus.PAID;
      record.reviewedBy = adminId;
      record.reviewedAt = new Date();
      return withdrawalRepo.save(record);
    });

    await this.auditService.log({
      adminId,
      action: AuditAction.WITHDRAWAL_PAID,
      module: AuditModuleCode.WITHDRAWAL,
      description: `提现打款：记录 ID=${withdrawalId}`,
    });
    return withdrawal;
  }

  /** 提现列表（会员仅本人，admin 全部）。 */
  async list(userId: number, role: string, query: QueryWithdrawalDto): Promise<PaginatedWithdrawals> {
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 20;

    const where: FindOptionsWhere<Withdrawal> = {};
    if (role !== UserRole.ADMIN) {
      where.userId = userId;
    }
    if (query.status) {
      where.status = query.status;
    }

    const [items, total] = await this.withdrawalRepo.findAndCount({
      where,
      order: { id: 'DESC' },
      skip: (page - 1) * pageSize,
      take: pageSize,
    });
    return { items, total, page, pageSize };
  }

  /** 提现详情（会员仅本人，admin 任意）。 */
  async findOne(id: number, userId: number, role: string): Promise<Withdrawal> {
    const withdrawal = await this.withdrawalRepo.findOne({ where: { id } });
    if (!withdrawal) {
      throw new BizException('提现记录不存在', ErrorCode.WITHDRAWAL_NOT_FOUND, HttpStatus.NOT_FOUND);
    }
    if (role !== UserRole.ADMIN && Number(withdrawal.userId) !== Number(userId)) {
      throw new BizException('无权查看该提现记录', ErrorCode.FORBIDDEN, HttpStatus.FORBIDDEN);
    }
    return withdrawal;
  }

  /** 审核（approve/reject 共用）：仅 pending 可审核；reject 退回余额。 */
  private async review(
    withdrawalId: number,
    adminId: number,
    target: WithdrawalStatus,
  ): Promise<Withdrawal> {
    return this.dataSource.transaction(async (manager) => {
      const withdrawalRepo = manager.getRepository(Withdrawal);
      const withdrawal = await withdrawalRepo.findOne({ where: { id: withdrawalId } });
      if (!withdrawal) {
        throw new BizException('提现记录不存在', ErrorCode.WITHDRAWAL_NOT_FOUND, HttpStatus.NOT_FOUND);
      }
      if (withdrawal.status !== WithdrawalStatus.PENDING) {
        throw new BizException('当前状态不可审核', ErrorCode.WITHDRAWAL_STATUS_FORBIDDEN);
      }

      withdrawal.status = target;
      withdrawal.reviewedBy = adminId;
      withdrawal.reviewedAt = new Date();
      await withdrawalRepo.save(withdrawal);

      if (target === WithdrawalStatus.REJECTED) {
        const wallet = await this.lockWallet(manager, withdrawal.userId);
        wallet.balance = new Decimal(wallet.balance).plus(withdrawal.amount).toFixed(2);
        await manager.getRepository(Wallet).save(wallet);
      }
      return withdrawal;
    });
  }

  /** 行级锁读取钱包。 */
  private async lockWallet(manager: EntityManager, userId: number): Promise<Wallet> {
    const walletRepo = manager.getRepository(Wallet);
    const wallet = await walletRepo.findOne({
      where: { userId },
      lock: { mode: 'pessimistic_write' },
    });
    if (!wallet) {
      throw new BizException('钱包不存在', ErrorCode.WALLET_NOT_FOUND, HttpStatus.NOT_FOUND);
    }
    return wallet;
  }

  /** 从 bonus_configs 读取提现参数（缺省走默认值）。 */
  private async getWithdrawalConfig(): Promise<WithdrawalConfig> {
    const cfg = await this.bonusConfigRepo.findOne({ where: { code: WITHDRAWAL_CONFIG_CODE } });
    const params = cfg?.params ?? {};
    return {
      minAmount: new Decimal(this.readString(params, 'minAmount', '100.00')),
      feeRate: new Decimal(this.readString(params, 'feeRate', '0.0100')),
      autoApprove: this.readBool(params, 'autoApprove', false),
    };
  }

  private readString(params: Record<string, unknown>, key: string, fallback: string): string {
    const value = params[key];
    return typeof value === 'string' ? value : typeof value === 'number' ? String(value) : fallback;
  }

  private readBool(params: Record<string, unknown>, key: string, fallback: boolean): boolean {
    const value = params[key];
    return typeof value === 'boolean' ? value : fallback;
  }
}
