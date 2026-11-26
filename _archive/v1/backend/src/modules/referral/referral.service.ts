import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, ILike, In, IsNull, LessThanOrEqual, Repository } from 'typeorm';

import { ReferralPath } from '../../entities/referral-path.entity';
import { User } from '../../entities/user.entity';
import { Level, UserRole, UserStatus } from '../../common/enums';
import {
  AdminNetworkMembersQueryDto,
} from './dto/admin-network.dto';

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

/** 网络管理树节点（admin 用，含直推数与团队规模）。 */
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

/** 网络管理下级分页结果。 */
export interface PaginatedNetworkMembers {
  items: NetworkMemberItem[];
  total: number;
  page: number;
  pageSize: number;
}

/** 职级人数分布项。 */
export interface NetworkLevelDistribution {
  level: Level;
  count: number;
}

/** 网络统计。 */
export interface NetworkStats {
  totalMembers: number;
  activeMembers: number;
  maxDepth: number;
  levelDistribution: NetworkLevelDistribution[];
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

  /**
   * 完整团队网络树（admin 用）。
   * 指定 root 时返回该会员为根的树；否则返回全部根会员（无推荐人且非管理员）组成的森林。
   */
  async getNetworkTree(rootId?: number, maxDepth: number = 3): Promise<NetworkTreeNode[]> {
    const safeMax = Math.min(Math.max(maxDepth, 1), 10);
    const [directCounts, teamCounts] = await Promise.all([
      this.countDescendants(1),
      this.countDescendants(null),
    ]);

    let roots: User[];
    if (rootId !== undefined && rootId !== null) {
      const root = await this.userRepo.findOne({ where: { id: rootId } });
      roots = root ? [root] : [];
    } else {
      roots = await this.userRepo.find({
        where: { referrerId: IsNull(), role: In([UserRole.MEMBER, UserRole.DISTRIBUTOR]) },
        order: { id: 'ASC' },
      });
    }

    return Promise.all(
      roots.map((user) => this.buildNetworkNode(user, 0, safeMax, directCounts, teamCounts)),
    );
  }

  /** 某会员的下级列表（分页 + 关键词搜索 + 职级筛选）。 */
  async getNetworkMembers(query: AdminNetworkMembersQueryDto): Promise<PaginatedNetworkMembers> {
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 20;

    const qb = this.referralPathRepo
      .createQueryBuilder('rp')
      .innerJoinAndSelect('rp.descendant', 'u')
      .where('rp.ancestor_id = :userId', { userId: query.userId });

    if (query.level) {
      qb.andWhere('u.level = :level', { level: query.level });
    }
    const keyword = query.keyword?.trim();
    if (keyword) {
      qb.andWhere('(u.username ILIKE :kw OR u.phone ILIKE :kw)', { kw: `%${keyword}%` });
    }

    const [rows, total] = await qb
      .orderBy('rp.depth', 'ASC')
      .addOrderBy('u.id', 'ASC')
      .skip((page - 1) * pageSize)
      .take(pageSize)
      .getManyAndCount();

    const items: NetworkMemberItem[] = rows.map((row) => ({
      userId: row.descendant.id,
      username: row.descendant.username,
      phone: row.descendant.phone,
      referralCode: row.descendant.referralCode,
      level: row.descendant.level,
      pvTotal: row.descendant.pvTotal,
      status: row.descendant.status,
      depth: row.depth,
    }));

    return { items, total, page, pageSize };
  }

  /** 按用户名/手机号模糊搜索会员（admin 网络管理用）。 */
  async searchNetworkMembers(keyword: string): Promise<NetworkSearchItem[]> {
    const pattern = `%${keyword.trim()}%`;
    const users = await this.userRepo.find({
      where: [{ username: ILike(pattern) }, { phone: ILike(pattern) }],
      order: { id: 'ASC' },
      take: 50,
    });
    return users.map((user) => ({
      id: user.id,
      username: user.username,
      phone: user.phone,
      referralCode: user.referralCode,
      level: user.level,
      pvTotal: user.pvTotal,
      status: user.status,
    }));
  }

  /** 网络统计：总会员、活跃会员、各职级人数、最大推荐深度。 */
  async getNetworkStats(): Promise<NetworkStats> {
    const roles = [UserRole.MEMBER, UserRole.DISTRIBUTOR];
    const [totalMembers, activeMembers, maxDepthRow, levelRows] = await Promise.all([
      this.userRepo.count({ where: { role: In(roles) } }),
      this.userRepo.count({ where: { role: In(roles), status: UserStatus.ACTIVE } }),
      this.referralPathRepo
        .createQueryBuilder('rp')
        .select('COALESCE(MAX(rp.depth), 0)', 'max')
        .getRawOne<{ max: number | string }>(),
      this.userRepo
        .createQueryBuilder('u')
        .select('u.level', 'level')
        .addSelect('COUNT(*)::int', 'count')
        .where('u.role IN (:...roles)', { roles })
        .groupBy('u.level')
        .getRawMany<{ level: Level; count: number | string }>(),
    ]);

    const levelMap = new Map(levelRows.map((row) => [row.level, Number(row.count ?? 0)]));
    return {
      totalMembers,
      activeMembers,
      maxDepth: Number(maxDepthRow?.max ?? 0),
      levelDistribution: Object.values(Level).map((level) => ({
        level,
        count: levelMap.get(level) ?? 0,
      })),
    };
  }

  /** 按祖先聚合后代数量；depth 为 null 表示全部层级，否则仅统计指定深度。 */
  private async countDescendants(depth: number | null): Promise<Map<number, number>> {
    const qb = this.referralPathRepo
      .createQueryBuilder('rp')
      .select('rp.ancestor_id', 'ancestorId')
      .addSelect('COUNT(*)::int', 'cnt')
      .groupBy('rp.ancestor_id');
    if (depth !== null) {
      qb.where('rp.depth = :depth', { depth });
    }
    const rows = await qb.getRawMany<{ ancestorId: number | string; cnt: number | string }>();
    return new Map(rows.map((row) => [Number(row.ancestorId), Number(row.cnt ?? 0)]));
  }

  private async buildNetworkNode(
    user: User,
    depth: number,
    maxDepth: number,
    directCounts: Map<number, number>,
    teamCounts: Map<number, number>,
  ): Promise<NetworkTreeNode> {
    const node: NetworkTreeNode = {
      id: user.id,
      username: user.username,
      referralCode: user.referralCode,
      level: user.level,
      pvTotal: user.pvTotal,
      depth,
      directCount: directCounts.get(user.id) ?? 0,
      teamSize: teamCounts.get(user.id) ?? 0,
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
      childrenPaths.map((path) =>
        this.buildNetworkNode(path.descendant, depth + 1, maxDepth, directCounts, teamCounts),
      ),
    );
    return node;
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
