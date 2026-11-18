import { ReferralService } from './referral.service';
import { Level, UserStatus } from '../../common/enums';

/** 构造链式 QueryBuilder mock。 */
function queryBuilder(overrides: Record<string, jest.Mock> = {}) {
  const builder: Record<string, jest.Mock> = {};
  const chain = (name: string): jest.Mock =>
    jest.fn(() => builder);
  ['select', 'addSelect', 'groupBy', 'where', 'andWhere', 'orderBy', 'addOrderBy', 'skip', 'take'].forEach(
    (name) => {
      builder[name] = overrides[name] ?? chain(name);
    },
  );
  builder.getRawOne = overrides.getRawOne ?? jest.fn(async () => ({ max: 0 }));
  builder.getRawMany = overrides.getRawMany ?? jest.fn(async () => []);
  builder.getManyAndCount = overrides.getManyAndCount ?? jest.fn(async () => [[], 0]);
  return builder;
}

describe('ReferralService（网络管理）', () => {
  let service: ReferralService;
  let referralPathRepo: {
    find: jest.Mock;
    findOne: jest.Mock;
    createQueryBuilder: jest.Mock;
  };
  let userRepo: {
    find: jest.Mock;
    findOne: jest.Mock;
    count: jest.Mock;
    createQueryBuilder: jest.Mock;
  };

  beforeEach(() => {
    referralPathRepo = { find: jest.fn(), findOne: jest.fn(), createQueryBuilder: jest.fn() };
    userRepo = { find: jest.fn(), findOne: jest.fn(), count: jest.fn(), createQueryBuilder: jest.fn() };
    service = new ReferralService(referralPathRepo as never, userRepo as never);
  });

  it('searchNetworkMembers：按用户名/手机号模糊搜索', async () => {
    userRepo.find.mockResolvedValue([
      { id: 3, username: 'member03', phone: '13800000003', referralCode: 'REF3', level: Level.V3, pvTotal: 2500, status: UserStatus.ACTIVE },
    ]);

    const result = await service.searchNetworkMembers('member03');

    expect(userRepo.find).toHaveBeenCalled();
    expect(result).toHaveLength(1);
    expect(result[0]).toMatchObject({ id: 3, username: 'member03', level: Level.V3 });
  });

  it('getNetworkStats：返回总会员/活跃会员/最大深度/职级分布', async () => {
    userRepo.count.mockResolvedValueOnce(20).mockResolvedValueOnce(18);
    referralPathRepo.createQueryBuilder.mockReturnValue(queryBuilder({ getRawOne: jest.fn(async () => ({ max: 2 })) }));
    userRepo.createQueryBuilder.mockReturnValue(queryBuilder({ getRawMany: jest.fn(async () => [{ level: Level.V3, count: '4' }]) }));

    const result = await service.getNetworkStats();

    expect(result.totalMembers).toBe(20);
    expect(result.activeMembers).toBe(18);
    expect(result.maxDepth).toBe(2);
    expect(result.levelDistribution.find((item) => item.level === Level.V3)?.count).toBe(4);
    expect(result.levelDistribution).toHaveLength(5);
  });
});
