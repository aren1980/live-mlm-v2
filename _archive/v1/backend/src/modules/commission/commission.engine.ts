import { Injectable } from '@nestjs/common';
import { Decimal } from 'decimal.js';

import { CommissionStatus, CommissionType, Level, UserRole } from '../../common/enums';
import { CommissionDTO } from './dto/commission.dto';

/** 佣金引擎的订单输入（由 SettlementService 从 Order + Product + User 组装）。 */
export interface CommissionOrderInput {
  /** 下单人（买家）。 */
  userId: number;
  /** 买家角色。 */
  role: UserRole;
  /** 买家职级（用于级差与经销身份判定）。 */
  level: Level;
  /** 实际销售额 = unit_price × quantity。 */
  totalAmount: string;
  /** 订单总 PV。 */
  totalPv: number;
  /** 零售单价快照。 */
  unitPrice: string;
  /** 成本/批发价（零售利润基数）。 */
  costPrice: string;
  /** 数量。 */
  quantity: number;
}

/** 佣金引擎的祖先输入（结构上兼容 ReferralService.getAncestors 返回值）。 */
export interface CommissionAncestor {
  ancestorId: number;
  depth: number;
  level: Level;
}

/** 职级佣金比例配置输入（结构上兼容 CommissionConfig 实体）。 */
export interface CommissionConfigInput {
  level: Level;
  directRate: string;
  indirectRate: string;
}

/** 奖金开关配置输入（结构上兼容 BonusConfig 实体）。 */
export interface BonusConfigInput {
  code: string;
  enabled: boolean;
  params: Record<string, unknown> | null;
}

/** 对碰/管理奖金编码常量，禁止散落字符串字面量。 */
export const BONUS_PAIRING = 'pairing';
export const BONUS_MANAGEMENT = 'management';

const ZERO = new Decimal(0);
const ZERO_RATE = '0.0000';

/**
 * 佣金计算引擎（纯函数，不写库、无副作用）。
 *
 * 奖金类型：
 * - retail：零售利润 = (零售价 − 成本价) × 数量，受益人为下单人本人（须具备经销身份）。
 * - direct：一级推荐奖金 = 实际销售额 × 一级上级 direct_rate。
 * - indirect：二级分销奖金 = 实际销售额 × 二级上级 indirect_rate。
 * - differential：级差奖金 = 实际销售额 × (上级 direct_rate − 下级 direct_rate)，逐层计算。
 * - pairing / management：可选奖金，默认关闭（bonus_configs.enabled 控制）。
 *
 * 金额全程 decimal.js，四舍五入到分；比例保留 4 位小数。仅处理 depth ∈ {1,2} 的祖先。
 */
@Injectable()
export class CommissionEngine {
  /**
   * 计算某订单产生的全部佣金明细。
   * @param order 订单/买家上下文
   * @param ancestors 祖先链（depth 1/2；引擎会再防御性过滤）
   * @param configs 职级比例配置
   * @param bonusConfigs 奖金开关与参数
   */
  calculate(
    order: CommissionOrderInput,
    ancestors: CommissionAncestor[],
    configs: CommissionConfigInput[],
    bonusConfigs: BonusConfigInput[],
  ): CommissionDTO[] {
    const result: CommissionDTO[] = [];
    const totalAmount = new Decimal(order.totalAmount);
    const configByLevel = new Map<Level, CommissionConfigInput>(configs.map((c) => [c.level, c]));

    // 1. 零售利润（本人，须具备经销身份且存在正差价）。
    if (this.hasDistributorIdentity(order.role, order.level)) {
      const margin = new Decimal(order.unitPrice).minus(order.costPrice).mul(order.quantity);
      if (margin.gt(ZERO)) {
        const retailBase = new Decimal(order.unitPrice).mul(order.quantity);
        const marginRate = retailBase.gt(ZERO) ? margin.div(retailBase) : ZERO;
        this.pushCommission(
          result,
          this.toDto(order.userId, order.userId, CommissionType.RETAIL, margin, marginRate.toFixed(4), order.totalPv, 0),
        );
      }
    }

    // 防御性过滤：仅保留一二级祖先，并按 depth 升序排列。
    const chain = ancestors
      .filter((a) => a.depth === 1 || a.depth === 2)
      .sort((a, b) => a.depth - b.depth);
    const direct = chain.find((a) => a.depth === 1);
    const indirect = chain.find((a) => a.depth === 2);

    const buyerRate = new Decimal(configByLevel.get(order.level)?.directRate ?? ZERO_RATE);

    // 2. 一级推荐 + 一级级差（上级=direct，下级=buyer）。
    if (direct) {
      const directRate = new Decimal(configByLevel.get(direct.level)?.directRate ?? ZERO_RATE);
      if (directRate.gt(ZERO)) {
        this.pushCommission(
          result,
          this.toDto(direct.ancestorId, order.userId, CommissionType.DIRECT, totalAmount.mul(directRate), directRate.toFixed(4), order.totalPv, 1),
        );
      }
      const diff = directRate.minus(buyerRate);
      if (diff.gt(ZERO)) {
        this.pushCommission(
          result,
          this.toDto(direct.ancestorId, order.userId, CommissionType.DIFFERENTIAL, totalAmount.mul(diff), diff.toFixed(4), order.totalPv, 1),
        );
      }
    }

    // 3. 二级分销 + 二级级差（上级=indirect，下级=direct）。
    if (indirect) {
      const indirectRate = new Decimal(configByLevel.get(indirect.level)?.indirectRate ?? ZERO_RATE);
      if (indirectRate.gt(ZERO)) {
        this.pushCommission(
          result,
          this.toDto(indirect.ancestorId, order.userId, CommissionType.INDIRECT, totalAmount.mul(indirectRate), indirectRate.toFixed(4), order.totalPv, 2),
        );
      }
      const directRate = direct ? new Decimal(configByLevel.get(direct.level)?.directRate ?? ZERO_RATE) : ZERO;
      const depth2Rate = new Decimal(configByLevel.get(indirect.level)?.directRate ?? ZERO_RATE);
      const diff = depth2Rate.minus(directRate);
      if (diff.gt(ZERO)) {
        this.pushCommission(
          result,
          this.toDto(indirect.ancestorId, order.userId, CommissionType.DIFFERENTIAL, totalAmount.mul(diff), diff.toFixed(4), order.totalPv, 2),
        );
      }
    }

    // 4. 可选奖金（默认关闭；规则细节待 P1 评审，此处为可运行的占位口径）。
    this.applyPairing(result, order, direct, indirect, totalAmount, bonusConfigs);
    this.applyManagement(result, order, direct, indirect, totalAmount, bonusConfigs);

    return result;
  }

  /** 经销身份：role=distributor，或职级达到 V2（经销商）及以上。 */
  private hasDistributorIdentity(role: UserRole, level: Level): boolean {
    return role === UserRole.DISTRIBUTOR || level !== Level.V1;
  }

  /** 对碰奖金（占位口径）：启用时按 params.ratio 计提，受益人取一级上级，cap 封顶。 */
  private applyPairing(
    result: CommissionDTO[],
    order: CommissionOrderInput,
    direct: CommissionAncestor | undefined,
    indirect: CommissionAncestor | undefined,
    totalAmount: Decimal,
    bonusConfigs: BonusConfigInput[],
  ): void {
    const cfg = bonusConfigs.find((b) => b.code === BONUS_PAIRING);
    if (!cfg?.enabled) {
      return;
    }
    const ratio = new Decimal(this.readString(cfg.params, 'ratio', ZERO_RATE) ?? ZERO_RATE);
    let amount = totalAmount.mul(ratio);
    const cap = this.readString(cfg.params, 'cap', null);
    if (cap !== null) {
      const capD = new Decimal(cap);
      if (amount.gt(capD)) {
        amount = capD;
      }
    }
    const target = direct ?? indirect;
    if (target && amount.gt(ZERO)) {
      this.pushCommission(
        result,
        this.toDto(target.ancestorId, order.userId, CommissionType.PAIRING, amount, ratio.toFixed(4), order.totalPv, target.depth),
      );
    }
  }

  /** 管理奖金（占位口径）：启用时按 params.ratio 计提，受益人取二级上级。 */
  private applyManagement(
    result: CommissionDTO[],
    order: CommissionOrderInput,
    direct: CommissionAncestor | undefined,
    indirect: CommissionAncestor | undefined,
    totalAmount: Decimal,
    bonusConfigs: BonusConfigInput[],
  ): void {
    const cfg = bonusConfigs.find((b) => b.code === BONUS_MANAGEMENT);
    if (!cfg?.enabled) {
      return;
    }
    const ratio = new Decimal(this.readString(cfg.params, 'ratio', ZERO_RATE) ?? ZERO_RATE);
    const amount = totalAmount.mul(ratio);
    const target = indirect ?? direct;
    if (target && amount.gt(ZERO)) {
      this.pushCommission(
        result,
        this.toDto(target.ancestorId, order.userId, CommissionType.MANAGEMENT, amount, ratio.toFixed(4), order.totalPv, target.depth),
      );
    }
  }

  private toDto(
    beneficiaryId: number,
    payerId: number,
    type: CommissionType,
    amount: Decimal,
    rate: string,
    pv: number,
    level: number,
  ): CommissionDTO {
    return {
      beneficiaryId,
      payerId,
      type,
      amount: amount.toFixed(2),
      rate,
      pv,
      level,
      status: CommissionStatus.FROZEN,
    };
  }

  /**
   * 将佣金明细写入结果，跳过金额四舍五入后为 0 的记录。
   * 极小销售额 × 低比例可能四舍五入到 0.00 元，这类明细不落库、不返回。
   */
  private pushCommission(result: CommissionDTO[], dto: CommissionDTO): void {
    if (new Decimal(dto.amount).lte(ZERO)) {
      return;
    }
    result.push(dto);
  }

  private readString(params: Record<string, unknown> | null, key: string, fallback: string | null): string | null {
    const value = params?.[key];
    if (typeof value === 'string') {
      return value;
    }
    if (typeof value === 'number') {
      return String(value);
    }
    return fallback;
  }
}
