import { LevelService } from './level.service';
import { User } from '../../entities/user.entity';
import { ReferralPath } from '../../entities/referral-path.entity';
import { CommissionConfig } from '../../entities/commission-config.entity';
import { PromotionRecord } from '../../entities/promotion-record.entity';
import { Level } from '../../common/enums';

/**
 * 职级晋升边界补测（QA 严过关）。
 * 聚焦：V1 不自动晋升、多级跳升取最高达标职级、PV 达标但直推人数不足不晋升。
 */
const CONFIGS = [
  { level: Level.V2, directRate: '0.1000', indirectRate: '0.0500', pvRequirement: 0, enabled: true },
  { level: Level.V3, directRate: '0.1500', indirectRate: '0.0800', pvRequirement: 1000, enabled: true },
  { level: Level.V4, directRate: '0.2000', indirectRate: '0.1000', pvRequirement: 5000, enabled: true },
  { level: Level.V5, directRate: '0.2500', indirectRate: '0.1200', pvRequirement: 20000, enabled: true },
] as CommissionConfig[];

describe('LevelService 边界补测', () => {
  let service: LevelService;
  let userRepo: { findOne: jest.Mock; find: jest.Mock; save: jest.Mock };
  let referralPathRepo: { find: jest.Mock };
  let configRepo: { find: jest.Mock };
  let promotionRepo: { create: jest.Mock; save: jest.Mock };

  beforeEach(() => {
    userRepo = { findOne: jest.fn(), find: jest.fn(), save: jest.fn() };
    referralPathRepo = { find: jest.fn() };
    configRepo = { find: jest.fn() };
    promotionRepo = { create: jest.fn((v: unknown) => v), save: jest.fn(async (v: unknown) => v) };
    service = new LevelService(userRepo as never, referralPathRepo as never, configRepo as never, promotionRepo as never);
  });

  it('V1 会员即使业绩/直推达标也不自动晋升（V1→V2 走人工/邀请流程）', async () => {
    const user = { id: 5, level: Level.V1, pvTotal: 0 } as User;
    userRepo.findOne.mockResolvedValue(user);
    userRepo.save.mockImplementation(async (u: User) => u);
    referralPathRepo.find.mockResolvedValue([
      { ancestorId: 5, descendantId: 10, depth: 1 } as ReferralPath,
      { ancestorId: 5, descendantId: 11, depth: 1 } as ReferralPath,
      { ancestorId: 5, descendantId: 12, depth: 1 } as ReferralPath,
    ]);
    userRepo.find.mockResolvedValue([
      { id: 10, pvTotal: 2000 } as User,
      { id: 11, pvTotal: 2000 } as User,
      { id: 12, pvTotal: 2000 } as User,
    ]);
    configRepo.find.mockResolvedValue(CONFIGS);

    const record = await service.evaluate(5);

    expect(record).toBeNull();
    expect(user.level).toBe(Level.V1);
    expect(userRepo.save).not.toHaveBeenCalled();
  });

  it('多级跳升：同时满足多个职级门槛时晋升到最高达标职级', async () => {
    const user = { id: 5, level: Level.V2, pvTotal: 0 } as User;
    userRepo.findOne.mockResolvedValue(user);
    userRepo.save.mockImplementation(async (u: User) => u);
    // 5 个直推，每个 pvTotal 1000 → 团队 PV 5000，直推人数 5
    referralPathRepo.find.mockResolvedValue(
      [10, 11, 12, 13, 14].map((id) => ({ ancestorId: 5, descendantId: id, depth: 1 }) as ReferralPath),
    );
    userRepo.find.mockResolvedValue(
      [10, 11, 12, 13, 14].map((id) => ({ id, pvTotal: 1000 }) as User),
    );
    configRepo.find.mockResolvedValue(CONFIGS);

    const record = await service.evaluate(5);

    expect(user.level).toBe(Level.V4); // V3 也达标，但 V4 更高
    expect(promotionRepo.create).toHaveBeenCalledWith(
      expect.objectContaining({ fromLevel: Level.V2, toLevel: Level.V4, pvAtPromotion: 5000 }),
    );
    expect(record).toBeDefined();
  });

  it('PV 达标但直推人数不足时不晋升（双条件缺一不可，默认口径）', async () => {
    const user = { id: 5, level: Level.V2, pvTotal: 0 } as User;
    userRepo.findOne.mockResolvedValue(user);
    userRepo.save.mockImplementation(async (u: User) => u);
    // 仅 1 个直推，但 PV 达 6000 → 直推人数不足 V3(2人)
    referralPathRepo.find.mockResolvedValue([
      { ancestorId: 5, descendantId: 10, depth: 1 } as ReferralPath,
    ]);
    userRepo.find.mockResolvedValue([{ id: 10, pvTotal: 6000 } as User]);
    configRepo.find.mockResolvedValue(CONFIGS);

    const record = await service.evaluate(5);

    expect(record).toBeNull();
    expect(user.level).toBe(Level.V2);
    expect(userRepo.save).not.toHaveBeenCalled();
  });

  it('addPv：pvTotal 为 null/undefined 时按 0 兜底累计', async () => {
    const user = { id: 1, pvTotal: undefined } as unknown as User;
    userRepo.findOne.mockResolvedValue(user);
    userRepo.save.mockImplementation(async (u: User) => u);

    await service.addPv(1, 80);

    expect(user.pvTotal).toBe(80);
  });
});
