import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, LessThanOrEqual, Repository } from 'typeorm';

import { ReferralPath } from '../../entities/referral-path.entity';
import { User } from '../../entities/user.entity';
import { Level } from '../../common/enums';

/** 祖先信息（供佣金结算与展示使用）。 */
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

/** 对外安全的推荐人信息。 */
export interface SafeReferrer {
  id: number;
  username: string;
  referralCode: string;
}

/** 团队树节点。 */
export interface TeamNode {
  userId: number;
  username: string;
  referralCode: string;
  level: Level;
  depth: number;
  children: TeamNode[];
}

/**
 * 合规红线：佣金结算最多追溯两级（depth ∈ {1, 2}）。
 * 所有涉及佣金祖先查询的逻辑必须收敛到本服务，禁止散落 depth<=N 的字面量。
 */
export const MAX_COMMISSION_DEPTH = 2;

/**
 * 层级关系服务（合规核心）。
 * 维护 referral_paths 闭包表，提供找祖先/找后代/团队树/邀请码校验，以及超二级阻断入口。
 */
@Injectable()
export class ReferralService {
  constructor(
    @InjectRepository(ReferralPath) private readonly referralPathRepo: Repository<ReferralPath>,
    @InjectRepository(User) private readonly userRepo: Repository<User>,
  ) {}

  /**
   * 为新注册用户写入推荐闭包链（在注册事务内调用）。
   * 仅落库两条记录：depth=1（直接推荐人）、depth=2（间接推荐人 = 推荐人的推荐人）。
   * 超二级（depth>2）不写入，从数据层硬性阻断其参与佣金结算，同时满足「关系可追溯」的合规要求。
   */
  async buildReferralChain(
    manager: EntityManager,
    newUserId: number,
    referrerId: number | null,
  ): Promise<void> {
    if (referrerId === null) {
      return;
    }

    const pathRepo = manager.getRepository(ReferralPath);
    await pathRepo.save(
      pathRepo.create({ ancestorId: referrerId, descendantId: newUserId, depth: 1 }),
    );

    const referrer = await manager.getRepository(User).findOne({ where: { id: referrerId } });
    if (referrer?.referrerId) {
      await pathRepo.save(
        pathRepo.create({ ancestorId: referrer.referrerId, descendantId: newUserId, depth: 2 }),
      );
    }
  }

  /**
   * 超二级阻断唯一入口：校验 ancestorId 是否为 descendantId 的两级以内祖先。
   * 结算引擎只对返回 true 的祖先计算佣金。
   */
  async checkTwoLevel(ancestorId: number, descendantId: number): Promise<boolean> {
    const path = await this.referralPathRepo.findOne({
      where: { ancestorId, descendantId, depth: LessThanOrEqual(MAX_COMMISSION_DEPTH) },
    });
    return path !== null;
  }

  /** 查询某用户的祖先链（默认且强制最多两级，供结算使用）。 */
  async getAncestors(userId: number, maxDepth: number = MAX_COMMISSION_DEPTH): Promise<ReferralAncestor[]> {
    const safeDepth = Math.min(maxDepth, MAX_COMMISSION_DEPTH);
    const rows = await this.referralPathRepo.find({
      where: { descendantId: userId, depth: LessThanOrEqual(safeDepth) },
      relations: { ancestor: true },
      order: { depth: 'ASC' },
    });
    return rows.map((row) => ({
      ancestorId: row.ancestorId,
      depth: row.depth,
      level: row.ancestor.level,
      referralCode: row.ancestor.referralCode,
      username: row.ancestor.username,
    }));
  }

  /** 查询某用户的直推/间接后代列表。 */
  async getDescendants(userId: number, maxDepth: number = MAX_COMMISSION_DEPTH): Promise<ReferralDescendant[]> {
    const rows = await this.referralPathRepo.find({
      where: { ancestorId: userId, depth: LessThanOrEqual(maxDepth) },
      relations: { descendant: true },
      order: { depth: 'ASC' },
    });
    return rows.map((row) => ({
      descendantId: row.descendantId,
      depth: row.depth,
      level: row.descendant.level,
      referralCode: row.descendant.referralCode,
      username: row.descendant.username,
    }));
  }

  /** 查询团队树（展示用，深度可配置但佣金仍受超二级阻断约束）。 */
  async getTeamTree(rootId: number, maxDepth: number = MAX_COMMISSION_DEPTH): Promise<TeamNode | null> {
    const root = await this.userRepo.findOne({ where: { id: rootId } });
    if (!root) {
      return null;
    }
    return this.buildTreeNode(root, 0, maxDepth);
  }

  /** 校验邀请码并返回完整用户（内部使用，含密码哈希，注意不要直接暴露）。 */
  async validateReferralCode(code: string): Promise<User | null> {
    return this.userRepo.findOne({ where: { referralCode: code } });
  }

  /** 校验邀请码并返回脱敏结果（供前端注册前校验展示）。 */
  async checkReferralCode(code: string): Promise<{ valid: boolean; referrer: SafeReferrer | null }> {
    const user = await this.validateReferralCode(code);
    return {
      valid: user !== null,
      referrer: user
        ? { id: user.id, username: user.username, referralCode: user.referralCode }
        : null,
    };
  }

  private async buildTreeNode(user: User, depth: number, maxDepth: number): Promise<TeamNode> {
    const node: TeamNode = {
      userId: user.id,
      username: user.username,
      referralCode: user.referralCode,
      level: user.level,
      depth,
      children: [],
    };

    if (depth >= maxDepth) {
      return node;
    }

    const childrenPaths = await this.referralPathRepo.find({
      where: { ancestorId: user.id, depth: 1 },
      relations: { descendant: true },
      order: { id: 'ASC' },
    });
    node.children = await Promise.all(
      childrenPaths.map((path) => this.buildTreeNode(path.descendant, depth + 1, maxDepth)),
    );
    return node;
  }
}
