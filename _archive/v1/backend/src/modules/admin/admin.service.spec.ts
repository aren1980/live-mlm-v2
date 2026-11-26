import { AdminService } from './admin.service';
import { User } from '../../entities/user.entity';
import { Level, UserRole, UserStatus } from '../../common/enums';
import { BizException } from '../../common/exceptions/business.exception';

describe('AdminService', () => {
  let userRepo: {
    findAndCount: jest.Mock;
    findOne: jest.Mock;
    save: jest.Mock;
    count: jest.Mock;
    createQueryBuilder: jest.Mock;
  };
  let walletRepo: { findOne: jest.Mock };
  let orderRepo: { count: jest.Mock; createQueryBuilder: jest.Mock };
  let commissionRepo: { createQueryBuilder: jest.Mock };
  let promotionRepo: { create: jest.Mock; save: jest.Mock };
  let referralService: { getAncestors: jest.Mock; getDescendants: jest.Mock; getTeamTree: jest.Mock };
  let auditService: { log: jest.Mock };
  let service: AdminService;

  beforeEach(() => {
    userRepo = {
      findAndCount: jest.fn(),
      findOne: jest.fn(),
      save: jest.fn(),
      count: jest.fn(),
      createQueryBuilder: jest.fn(),
    };
    walletRepo = { findOne: jest.fn() };
    orderRepo = { count: jest.fn(), createQueryBuilder: jest.fn() };
    commissionRepo = { createQueryBuilder: jest.fn() };
    promotionRepo = { create: jest.fn(), save: jest.fn() };
    referralService = { getAncestors: jest.fn(), getDescendants: jest.fn(), getTeamTree: jest.fn() };
    auditService = { log: jest.fn() };

    service = new AdminService(
      userRepo as never,
      walletRepo as never,
      orderRepo as never,
      commissionRepo as never,
      promotionRepo as never,
      referralService as never,
      auditService as never,
    );
  });

  function user(overrides: Partial<User> = {}): User {
    return {
      id: 1,
      username: 'alice',
      phone: '13800000000',
      email: null,
      passwordHash: 'hash',
      role: UserRole.MEMBER,
      referralCode: 'ABC12345',
      referrerId: null,
      level: Level.V1,
      pvTotal: 0,
      status: UserStatus.ACTIVE,
      remark: null,
      createdAt: new Date('2024-01-01T00:00:00.000Z'),
      updatedAt: new Date('2024-01-01T00:00:00.000Z'),
      ...overrides,
    } as User;
  }

  it('list：无关键词时按基础条件分页查询', async () => {
    const u = user();
    userRepo.findAndCount.mockResolvedValue([[u], 1]);

    const result = await service.list({ page: 1, pageSize: 20 });

    expect(userRepo.findAndCount).toHaveBeenCalledWith(
      expect.objectContaining({ where: [{}], skip: 0, take: 20 }),
    );
    expect(result.total).toBe(1);
    expect(result.items[0].remark).toBeNull();
  });

  it('list：关键词触发 username/phone 模糊搜索（OR）', async () => {
    userRepo.findAndCount.mockResolvedValue([[], 0]);

    await service.list({ keyword: '138' });

    const call = userRepo.findAndCount.mock.calls[0][0] as { where: unknown[] };
    expect(call.where).toHaveLength(2);
  });

  it('detail：返回基本信息、钱包与团队规模', async () => {
    const u = user();
    userRepo.findOne.mockResolvedValue(u);
    walletRepo.findOne.mockResolvedValue({ userId: 1, balance: '10.00' });
    referralService.getAncestors.mockResolvedValue([{ ancestorId: 2, depth: 1 }]);
    referralService.getDescendants.mockResolvedValue([
      { descendantId: 3, depth: 1 },
      { descendantId: 4, depth: 2 },
    ]);

    const result = await service.detail(1);

    expect(result.user.id).toBe(1);
    expect(result.wallet).toEqual({ userId: 1, balance: '10.00' });
    expect(result.team.directCount).toBe(1);
    expect(result.team.teamSize).toBe(2);
  });

  it('update：手动调整职级时写晋升记录', async () => {
    const u = user({ level: Level.V1, pvTotal: 1200 });
    const saved = user({ level: Level.V3, pvTotal: 1200 });
    userRepo.findOne.mockResolvedValue(u);
    userRepo.save.mockResolvedValue(saved);
    promotionRepo.create.mockReturnValue({ userId: 1, fromLevel: Level.V1, toLevel: Level.V3 });
    promotionRepo.save.mockResolvedValue({});

    const result = await service.update(1, { level: Level.V3, remark: '重点会员' });

    expect(promotionRepo.save).toHaveBeenCalled();
    expect(userRepo.save).toHaveBeenCalled();
    expect(result.level).toBe(Level.V3);
  });

  it('update：用户不存在时抛业务异常', async () => {
    userRepo.findOne.mockResolvedValue(null);

    await expect(service.update(999, { status: UserStatus.FROZEN })).rejects.toBeInstanceOf(BizException);
  });

  it('dashboardAnalytics：返回完整图表与环比结构', async () => {
    const qb = () => {
      const builder: Record<string, jest.Mock> = {
        select: jest.fn(),
        addSelect: jest.fn(),
        where: jest.fn(),
        andWhere: jest.fn(),
        innerJoin: jest.fn(),
        groupBy: jest.fn(),
        addGroupBy: jest.fn(),
        orderBy: jest.fn(),
        limit: jest.fn(),
        getRawMany: jest.fn().mockResolvedValue([]),
        getRawOne: jest.fn().mockResolvedValue({ total: '0', cnt: '0' }),
      };
      for (const [key, fn] of Object.entries(builder)) {
        if (key !== 'getRawMany' && key !== 'getRawOne') {
          fn.mockReturnValue(builder);
        }
      }
      return builder;
    };

    userRepo.createQueryBuilder.mockImplementation(qb);
    userRepo.count.mockResolvedValue(0);
    orderRepo.createQueryBuilder.mockImplementation(qb);
    commissionRepo.createQueryBuilder.mockImplementation(qb);

    const result = await service.dashboardAnalytics();

    expect(result.commissionTypeBreakdown).toHaveLength(6);
    expect(result.commissionTypeBreakdown[0].amount).toBe('0.00');
    expect(result.levelDistribution).toHaveLength(5);
    expect(result.memberTrend).toHaveLength(30);
    expect(result.topSellers).toEqual([]);
    expect(result.topProducts).toEqual([]);
    expect(result.growth.members).toEqual({ current: 0, previous: 0, rate: 0 });
    expect(result.growth.sales.rate).toBe(0);
    expect(result.growth.pendingCommission.rate).toBe(0);
    expect(result.growth.todayNewMembers.rate).toBe(0);
  });
});
