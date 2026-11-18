import { HttpStatus, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, EntityManager, Repository } from 'typeorm';
import { Decimal } from 'decimal.js';

import { Order } from '../../entities/order.entity';
import { Product } from '../../entities/product.entity';
import { User } from '../../entities/user.entity';
import { Commission } from '../../entities/commission.entity';
import { Wallet } from '../../entities/wallet.entity';
import { WalletTransaction } from '../../entities/wallet-transaction.entity';
import { SettlementTask } from '../../entities/settlement-task.entity';
import { CommissionConfig } from '../../entities/commission-config.entity';
import { BonusConfig } from '../../entities/bonus-config.entity';
import {
  CommissionStatus,
  OrderStatus,
  SettlementStatus,
  WalletTransactionType,
} from '../../common/enums';
import { BizException } from '../../common/exceptions/business.exception';
import { ErrorCode } from '../../common/constants/error-code.constant';
import { MAX_COMMISSION_DEPTH, ReferralService } from '../referral/referral.service';
import { CommissionEngine } from '../commission/commission.engine';
import { CommissionDTO } from '../commission/dto/commission.dto';
import { LevelService } from '../level/level.service';

/** 冷静期配置编码（存于 bonus_configs，params.days）。 */
export const COOLDOWN_CONFIG_CODE = 'cooldown';
/** 默认冷静期天数。 */
export const DEFAULT_COOLDOWN_DAYS = 7;

const MS_PER_DAY = 24 * 60 * 60 * 1000;

/** 结算结果。 */
export interface SettlementResult {
  orderId: number;
  status: SettlementStatus;
  commissions: CommissionDTO[];
  taskId?: number;
}

/**
 * 结算调度服务（幂等）。
 *
 * 流程：幂等校验 → 取订单/祖先 → 佣金引擎纯函数计算 → 事务写 commissions + 钱包（冷静期冻结）
 * → 累计 PV + 职级晋升评估。冷静期过后由 releaseFrozenCommissions 解冻。
 */
@Injectable()
export class SettlementService {
  constructor(
    private readonly dataSource: DataSource,
    @InjectRepository(SettlementTask) private readonly taskRepo: Repository<SettlementTask>,
    @InjectRepository(Order) private readonly orderRepo: Repository<Order>,
    @InjectRepository(Product) private readonly productRepo: Repository<Product>,
    @InjectRepository(User) private readonly userRepo: Repository<User>,
    @InjectRepository(CommissionConfig) private readonly configRepo: Repository<CommissionConfig>,
    @InjectRepository(BonusConfig) private readonly bonusConfigRepo: Repository<BonusConfig>,
    private readonly referralService: ReferralService,
    private readonly commissionEngine: CommissionEngine,
    private readonly levelService: LevelService,
  ) {}

  /** 订单结算入口（幂等，供 BullMQ processor 调用）。 */
  async settleOrder(orderId: number): Promise<SettlementResult> {
    const existing = await this.taskRepo.findOne({ where: { orderId } });
    if (existing) {
      if (existing.status === SettlementStatus.DONE) {
        return {
          orderId,
          status: existing.status,
          commissions: this.readCommissions(existing.payload),
          taskId: existing.id,
        };
      }
      if (existing.status === SettlementStatus.RUNNING) {
        return { orderId, status: existing.status, commissions: [], taskId: existing.id };
      }
    }

    // 抢占任务：settlement_tasks.order_id 唯一约束兜底并发重复投递。
    let task = existing;
    if (!task) {
      task = this.taskRepo.create({ orderId, status: SettlementStatus.RUNNING });
      try {
        task = await this.taskRepo.save(task);
      } catch (err) {
        if (this.isUniqueViolation(err)) {
          return { orderId, status: SettlementStatus.RUNNING, commissions: [] };
        }
        throw err;
      }
    } else {
      task.status = SettlementStatus.RUNNING;
      task = await this.taskRepo.save(task);
    }

    try {
      const commissions = await this.executeSettlement(orderId);
      task.status = SettlementStatus.DONE;
      task.payload = { commissions };
      task.finishedAt = new Date();
      await this.taskRepo.save(task);
      return { orderId, status: SettlementStatus.DONE, commissions, taskId: task.id };
    } catch (err) {
      task.status = SettlementStatus.FAILED;
      task.finishedAt = new Date();
      await this.taskRepo.save(task).catch(() => undefined);
      throw err;
    }
  }

  /** 冷静期解冻：把已到冷静期的 frozen 佣金转为 settled（frozen_balance → balance）。 */
  async releaseFrozenCommissions(now: Date = new Date()): Promise<number> {
    const configs = await this.bonusConfigRepo.find();
    const cooldownDays = this.getCooldownDays(configs);
    const cutoff = new Date(now.getTime() - cooldownDays * MS_PER_DAY);

    let released = 0;
    await this.dataSource.transaction(async (manager) => {
      const commissionRepo = manager.getRepository(Commission);
      const walletRepo = manager.getRepository(Wallet);

      const frozen = await commissionRepo.find({ where: { status: CommissionStatus.FROZEN } });
      const due = frozen.filter((c) => c.settledAt !== null && c.settledAt.getTime() <= cutoff.getTime());

      for (const commission of due) {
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

          // 记录钱包流水：佣金解冻入账（credit）。
          const transactionRepo = manager.getRepository(WalletTransaction);
          await transactionRepo.save(
            transactionRepo.create({
              userId: commission.beneficiaryId,
              type: WalletTransactionType.CREDIT,
              amount: commission.amount,
              balanceAfter: wallet.balance,
              reason: '佣金解冻入账',
              refType: 'commission',
              refId: commission.id,
            }),
          );
        }
        released += 1;
      }
    });

    return released;
  }

  /**
   * 退款追佣（一期仅支持冷静期内退款）。
   * 直接把 frozen 佣金置为 refunded 并扣减 frozen_balance；已解冻（settled/withdrawn）则拒绝，
   * 避免向已提现账户追讨坏账。
   */
  async refundOrder(orderId: number): Promise<{ refunded: number }> {
    const order = await this.orderRepo.findOne({ where: { id: orderId } });
    if (!order) {
      throw new BizException('订单不存在', ErrorCode.ORDER_NOT_FOUND, HttpStatus.NOT_FOUND);
    }

    let refunded = 0;
    await this.dataSource.transaction(async (manager) => {
      const commissionRepo = manager.getRepository(Commission);
      const walletRepo = manager.getRepository(Wallet);

      const commissions = await commissionRepo.find({ where: { orderId } });
      const settledOrWithdrawn = commissions.filter(
        (c) => c.status === CommissionStatus.SETTLED || c.status === CommissionStatus.WITHDRAWN,
      );
      if (settledOrWithdrawn.length > 0) {
        throw new BizException('佣金已过冷静期，一期仅支持冻结期退款追佣', ErrorCode.SETTLEMENT_REFUND_NOT_ALLOWED);
      }

      const frozen = commissions.filter((c) => c.status === CommissionStatus.FROZEN);
      for (const commission of frozen) {
        commission.status = CommissionStatus.REFUNDED;
        await commissionRepo.save(commission);

        const wallet = await walletRepo.findOne({
          where: { userId: commission.beneficiaryId },
          lock: { mode: 'pessimistic_write' },
        });
        if (wallet) {
          wallet.frozenBalance = new Decimal(wallet.frozenBalance).minus(commission.amount).toFixed(2);
          const totalEarned = new Decimal(wallet.totalEarned).minus(commission.amount);
          wallet.totalEarned = totalEarned.lt(0) ? '0.00' : totalEarned.toFixed(2);
          await walletRepo.save(wallet);
        }
        refunded += 1;
      }
    });

    return { refunded };
  }

  /** 读取只读数据 + 计算佣金 + 事务落账。 */
  private async executeSettlement(orderId: number): Promise<CommissionDTO[]> {
    const order = await this.orderRepo.findOne({ where: { id: orderId } });
    if (!order) {
      throw new BizException('订单不存在', ErrorCode.ORDER_NOT_FOUND, HttpStatus.NOT_FOUND);
    }
    if (order.status !== OrderStatus.COMPLETED) {
      throw new BizException('订单未完成，不能结算', ErrorCode.SETTLEMENT_ORDER_NOT_COMPLETED);
    }

    const product = await this.productRepo.findOne({ where: { id: order.productId } });
    if (!product) {
      throw new BizException('商品不存在', ErrorCode.PRODUCT_NOT_FOUND, HttpStatus.NOT_FOUND);
    }
    const buyer = await this.userRepo.findOne({ where: { id: order.userId } });
    if (!buyer) {
      throw new BizException('用户不存在', ErrorCode.USER_NOT_FOUND, HttpStatus.NOT_FOUND);
    }

    const ancestors = await this.referralService.getAncestors(order.userId, MAX_COMMISSION_DEPTH);
    const configs = await this.configRepo.find({ where: { enabled: true } });
    const bonusConfigs = await this.bonusConfigRepo.find();

    const commissions = this.commissionEngine.calculate(
      {
        userId: order.userId,
        role: buyer.role,
        level: buyer.level,
        totalAmount: order.totalAmount,
        totalPv: order.totalPv,
        unitPrice: order.unitPrice,
        costPrice: product.costPrice,
        quantity: order.quantity,
      },
      ancestors,
      configs,
      bonusConfigs,
    );

    await this.dataSource.transaction(async (manager) => {
      await this.persistCommissions(manager, order, commissions);
      // 冷静期冻结：佣金先入 frozen_balance，status=frozen（CommissionDTO 已置 frozen）。
      for (const dto of commissions) {
        await this.creditFrozen(manager, dto);
      }
      // 累计买家个人 PV（供其直推上级的「直推团队 PV」晋升口径使用）。
      await this.levelService.addPv(order.userId, order.totalPv, manager);
      // 买家直推上级的团队 PV 随本单变化，触发职级晋升评估。
      const direct = ancestors.find((a) => a.depth === 1);
      if (direct) {
        await this.levelService.evaluate(direct.ancestorId, manager);
      }
    });

    return commissions;
  }

  private async persistCommissions(
    manager: EntityManager,
    order: Order,
    dtos: CommissionDTO[],
  ): Promise<void> {
    const repo = manager.getRepository(Commission);
    for (const dto of dtos) {
      await repo.save(
        repo.create({
          orderId: order.id,
          beneficiaryId: dto.beneficiaryId,
          payerId: dto.payerId,
          type: dto.type,
          amount: dto.amount,
          rate: dto.rate,
          pv: dto.pv,
          level: dto.level,
          status: dto.status,
          settledAt: new Date(),
        }),
      );
    }
  }

  private async creditFrozen(manager: EntityManager, dto: CommissionDTO): Promise<void> {
    const repo = manager.getRepository(Wallet);
    let wallet = await repo.findOne({
      where: { userId: dto.beneficiaryId },
      lock: { mode: 'pessimistic_write' },
    });
    if (!wallet) {
      wallet = repo.create({
        userId: dto.beneficiaryId,
        balance: '0.00',
        frozenBalance: '0.00',
        totalEarned: '0.00',
        totalWithdrawn: '0.00',
      });
    }
    wallet.frozenBalance = new Decimal(wallet.frozenBalance).plus(dto.amount).toFixed(2);
    wallet.totalEarned = new Decimal(wallet.totalEarned).plus(dto.amount).toFixed(2);
    await repo.save(wallet);
  }

  private getCooldownDays(configs: BonusConfig[]): number {
    const cfg = configs.find((c) => c.code === COOLDOWN_CONFIG_CODE);
    const raw = cfg?.params?.['days'];
    const days = typeof raw === 'number' ? raw : typeof raw === 'string' ? Number(raw) : NaN;
    return Number.isFinite(days) && days > 0 ? days : DEFAULT_COOLDOWN_DAYS;
  }

  private readCommissions(payload: Record<string, unknown> | null): CommissionDTO[] {
    if (!payload) {
      return [];
    }
    const commissions = payload['commissions'];
    return Array.isArray(commissions) ? (commissions as CommissionDTO[]) : [];
  }

  private isUniqueViolation(err: unknown): boolean {
    return typeof err === 'object' && err !== null && (err as { code?: string }).code === '23505';
  }
}
