import { HttpStatus, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, In, Repository } from 'typeorm';

import { User } from '../../entities/user.entity';
import { ReferralPath } from '../../entities/referral-path.entity';
import { CommissionConfig } from '../../entities/commission-config.entity';
import { PromotionRecord } from '../../entities/promotion-record.entity';
import { Level } from '../../common/enums';
import { BizException } from '../../common/exceptions/business.exception';
import { ErrorCode } from '../../common/constants/error-code.constant';

/** 职级排序（V1 最低 → V5 最高）。 */
export const LEVEL_ORDER: Record<Level, number> = {
  [Level.V1]: 0,
  [Level.V2]: 1,
  [Level.V3]: 2,
  [Level.V4]: 3,
  [Level.V5]: 4,
};

/**
 * 各职级晋升所需的「直推人数」门槛（占位默认值）。
 * 一期以常量承载，后续可下沉到 level_configs 配置表，保持与 commission_configs.pv_requirement 双条件口径。
 */
export const DIRECT_REFERRAL_REQUIREMENTS: Record<Level, number> = {
  [Level.V1]: 0,
  [Level.V2]: 0,
  [Level.V3]: 2,
  [Level.V4]: 5,
  [Level.V5]: 10,
};

/** 职级晋升评估选项（use_team_volume 预留，默认关）。 */
export interface LevelEvaluationOptions {
  /**
   * 是否启用「团队累计业绩」口径（统计全部层级后代 PV）。
   * 默认 false：个人业绩 = 直推团队 PV（仅 depth=1 后代）。
   */
  useTeamVolume?: boolean;
}

/** 晋升评估所需的团队指标。 */
export interface TeamMetrics {
  /** 个人业绩（默认=直推团队 PV；use_team_volume=true 时为全团队 PV）。 */
  teamPv: number;
  /** 直推人数（depth=1 后代数量）。 */
  directCount: number;
}

/**
 * 职级管理服务：累计 PV、晋升判定。
 *
 * 口径（见系统设计 §10.4）：
 * - 默认「个人业绩（直推团队 PV）+ 直推人数」双条件。
 * - 个人业绩默认 = 直推团队 PV（depth=1 后代的 pv_total 之和），use_team_volume 开启后扩展为全团队累计 PV。
 * - 达 commission_configs.pv_requirement 且直推人数达标 → 自动晋升并写 promotion_records。
 */
@Injectable()
export class LevelService {
  constructor(
    @InjectRepository(User) private readonly userRepo: Repository<User>,
    @InjectRepository(ReferralPath) private readonly referralPathRepo: Repository<ReferralPath>,
    @InjectRepository(CommissionConfig) private readonly configRepo: Repository<CommissionConfig>,
    @InjectRepository(PromotionRecord) private readonly promotionRepo: Repository<PromotionRecord>,
  ) {}

  /**
   * 累计用户有效 PV（订单结算后调用）。
   * 传入 manager 时在同一事务内执行，保证与佣金/钱包落账原子。
   */
  async addPv(userId: number, pv: number, manager?: EntityManager): Promise<void> {
    const repo = manager ? manager.getRepository(User) : this.userRepo;
    const user = await repo.findOne({ where: { id: userId } });
    if (!user) {
      throw new BizException('用户不存在', ErrorCode.USER_NOT_FOUND, HttpStatus.NOT_FOUND);
    }
    user.pvTotal = (user.pvTotal ?? 0) + pv;
    await repo.save(user);
  }

  /**
   * 职级晋升评估（订单结算后触发）。
   * 返回晋升记录；未达门槛返回 null。传入 manager 时在同一事务内执行。
   */
  async evaluate(
    userId: number,
    manager?: EntityManager,
    options: LevelEvaluationOptions = {},
  ): Promise<PromotionRecord | null> {
    const userRepo = manager ? manager.getRepository(User) : this.userRepo;
    const pathRepo = manager ? manager.getRepository(ReferralPath) : this.referralPathRepo;
    const configRepo = manager ? manager.getRepository(CommissionConfig) : this.configRepo;
    const promotionRepo = manager ? manager.getRepository(PromotionRecord) : this.promotionRepo;

    const user = await userRepo.findOne({ where: { id: userId } });
    if (!user) {
      throw new BizException('用户不存在', ErrorCode.USER_NOT_FOUND, HttpStatus.NOT_FOUND);
    }

    // V1→V2（升级经销商）为人工/购买/邀请流程，不在本自动晋升口径内（见系统设计 §九.2）。
    if (user.level === Level.V1) {
      return null;
    }

    const metrics = await this.computeTeamMetrics(userId, pathRepo, userRepo, options.useTeamVolume ?? false);
    const configs = await configRepo.find({ where: { enabled: true } });
    const target = this.determineTargetLevel(user.level, metrics.teamPv, metrics.directCount, configs);

    if (target === null || LEVEL_ORDER[target] <= LEVEL_ORDER[user.level]) {
      return null;
    }

    const fromLevel = user.level;
    user.level = target;
    await userRepo.save(user);

    const record = promotionRepo.create({
      userId: user.id,
      fromLevel,
      toLevel: target,
      reason: '订单结算自动晋升（个人业绩+直推人数达标）',
      pvAtPromotion: metrics.teamPv,
    });
    return promotionRepo.save(record);
  }

  /** 计算团队指标：直推人数 + 团队 PV。 */
  private async computeTeamMetrics(
    userId: number,
    pathRepo: Repository<ReferralPath>,
    userRepo: Repository<User>,
    useTeamVolume: boolean,
  ): Promise<TeamMetrics> {
    const paths = await pathRepo.find({
      where: useTeamVolume ? { ancestorId: userId } : { ancestorId: userId, depth: 1 },
    });

    const directCount = useTeamVolume
      ? paths.filter((p) => p.depth === 1).length
      : paths.length;

    const descendantIds = Array.from(new Set(paths.map((p) => p.descendantId)));
    let teamPv = 0;
    if (descendantIds.length > 0) {
      const descendants = await userRepo.find({ where: { id: In(descendantIds) } });
      teamPv = descendants.reduce((sum, u) => sum + (u.pvTotal ?? 0), 0);
    }

    return { teamPv, directCount };
  }

  /** 在启用的职级配置中，选出满足双条件且职级最高的目标职级。 */
  private determineTargetLevel(
    current: Level,
    teamPv: number,
    directCount: number,
    configs: CommissionConfig[],
  ): Level | null {
    let best: Level | null = null;
    for (const cfg of configs) {
      if (LEVEL_ORDER[cfg.level] <= LEVEL_ORDER[current]) {
        continue;
      }
      const pvOk = teamPv >= cfg.pvRequirement;
      const directOk = directCount >= (DIRECT_REFERRAL_REQUIREMENTS[cfg.level] ?? 0);
      if (pvOk && directOk && (best === null || LEVEL_ORDER[cfg.level] > LEVEL_ORDER[best])) {
        best = cfg.level;
      }
    }
    return best;
  }
}
