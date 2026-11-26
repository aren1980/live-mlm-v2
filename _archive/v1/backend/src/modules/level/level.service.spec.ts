import { LevelService } from './level.service';
import { User } from '../../entities/user.entity';
import { ReferralPath } from '../../entities/referral-path.entity';
import { CommissionConfig } from '../../entities/commission-config.entity';
import { PromotionRecord } from '../../entities/promotion-record.entity';
import { Level } from '../../common/enums';

const CONFIGS = [
  { level: Level.V2, directRate: '0.1000', indirectRate: '0.0500', pvRequirement: 0, enabled: true },
  { level: Level.V3, directRate: '0.1500', indirectRate: '0.0800', pvRequirement: 1000, enabled: true },
  { level: Level.V4, directRate: '0.2000', indirectRate: '0.1000', pvRequirement: 5000, enabled: true },
  { level: Level.V5, directRate: '0.2500', indirectRate: '0.1200', pvRequirement: 20000, enabled: true },
] as CommissionConfig[];

describe('LevelService', () => {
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
    service = new LevelService(
      userRepo as never,
      referralPathRepo as never,
      configRepo as never,
      promotionRepo as never,
    );
  });

  it('addPv：累计用户有效 PV', async () => {
    const user = { id: 1, pvTotal: 120 } as User;
    userRepo.findOne.mockResolvedValue(user);
    userRepo.save.mockImplementation(async (u: User) => u);

    await service.addPv(1, 80);

    expect(user.pvTotal).toBe(200);
    expect(userRepo.save).toHaveBeenCalledWith(user);
  });

  it('evaluate：个人业绩(直推团队PV)+直推人数双条件达标时晋升并写记录', async () => {
    const user = { id: 5, level: Level.V2, pvTotal: 0 } as User;
    userRepo.findOne.mockResolvedValue(user);
    userRepo.find.mockResolvedValue([
      { id: 10, pvTotal: 600 } as User,
      { id: 11, pvTotal: 500 } as User,
    ]);
    userRepo.save.mockImplementation(async (u: User) => u);
    referralPathRepo.find.mockResolvedValue([
      { ancestorId: 5, descendantId: 10, depth: 1 } as ReferralPath,
      { ancestorId: 5, descendantId: 11, depth: 1 } as ReferralPath,
    ]);
    configRepo.find.mockResolvedValue(CONFIGS);

    const record = await service.evaluate(5);

    expect(user.level).toBe(Level.V3);
    expect(promotionRepo.create).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: 5,
        fromLevel: Level.V2,
        toLevel: Level.V3,
        pvAtPromotion: 1100,
      }),
    );
    expect(record).toBeDefined();
  });

  it('evaluate：未达门槛时不晋升', async () => {
    const user = { id: 5, level: Level.V1, pvTotal: 0 } as User;
    userRepo.findOne.mockResolvedValue(user);
    userRepo.find.mockResolvedValue([]);
    referralPathRepo.find.mockResolvedValue([]);
    configRepo.find.mockResolvedValue(CONFIGS);

    const record = await service.evaluate(5);

    expect(record).toBeNull();
    expect(user.level).toBe(Level.V1);
    expect(userRepo.save).not.toHaveBeenCalled();
  });

  it('evaluate：use_team_volume 开启后统计全团队 PV（直推人数仍按 depth=1）', async () => {
    const user = { id: 5, level: Level.V2, pvTotal: 0 } as User;
    userRepo.findOne.mockResolvedValue(user);
    userRepo.find.mockResolvedValue([
      { id: 10, pvTotal: 800 } as User,
      { id: 11, pvTotal: 300 } as User,
    ]);
    userRepo.save.mockImplementation(async (u: User) => u);
    referralPathRepo.find.mockResolvedValue([
      { ancestorId: 5, descendantId: 10, depth: 1 } as ReferralPath,
      { ancestorId: 5, descendantId: 11, depth: 2 } as ReferralPath,
    ]);
    configRepo.find.mockResolvedValue(CONFIGS);

    const record = await service.evaluate(5, undefined, { useTeamVolume: true });

    // 全团队 PV=1100 达标 V3，但直推人数=1 不满足 V3(2人) → 不晋升。
    expect(record).toBeNull();
    expect(user.level).toBe(Level.V2);
  });
});
