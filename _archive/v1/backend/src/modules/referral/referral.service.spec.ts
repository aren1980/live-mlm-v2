import { EntityManager } from 'typeorm';

import { ReferralService } from './referral.service';
import { ReferralPath } from '../../entities/referral-path.entity';
import { User } from '../../entities/user.entity';
import { Level } from '../../common/enums';

describe('ReferralService', () => {
  let service: ReferralService;
  let referralPathRepo: { findOne: jest.Mock; find: jest.Mock };
  let userRepo: { findOne: jest.Mock };

  beforeEach(() => {
    referralPathRepo = { findOne: jest.fn(), find: jest.fn() };
    userRepo = { findOne: jest.fn() };
    service = new ReferralService(referralPathRepo as never, userRepo as never);
  });

  it('buildReferralChain：写入 depth=1 与 depth=2 两条闭包记录', async () => {
    const pathTxRepo = {
      create: jest.fn((value: unknown) => value),
      save: jest.fn(async (value: unknown) => value),
    };
    const userTxRepo = {
      findOne: jest.fn(async () => ({ id: 5, referrerId: 3 }) as User),
    };
    const manager = {
      getRepository: jest.fn((entity: unknown) => (entity === ReferralPath ? pathTxRepo : userTxRepo)),
    } as unknown as EntityManager;

    await service.buildReferralChain(manager, 10, 5);

    expect(pathTxRepo.save).toHaveBeenCalledTimes(2);
    expect(pathTxRepo.save).toHaveBeenNthCalledWith(1, { ancestorId: 5, descendantId: 10, depth: 1 });
    expect(pathTxRepo.save).toHaveBeenNthCalledWith(2, { ancestorId: 3, descendantId: 10, depth: 2 });
  });

  it('buildReferralChain：无推荐人时不写入任何记录', async () => {
    const pathTxRepo = {
      create: jest.fn((value: unknown) => value),
      save: jest.fn(),
    };
    const manager = {
      getRepository: jest.fn(() => pathTxRepo),
    } as unknown as EntityManager;

    await service.buildReferralChain(manager, 10, null);
    expect(pathTxRepo.save).not.toHaveBeenCalled();
  });

  it('getAncestors：仅返回 depth<=2 的祖先（超二级阻断）', async () => {
    referralPathRepo.find.mockResolvedValue([
      { ancestorId: 2, descendantId: 10, depth: 1, ancestor: { level: Level.V2, referralCode: 'X1', username: 'u2' } },
      { ancestorId: 3, descendantId: 10, depth: 2, ancestor: { level: Level.V1, referralCode: 'X2', username: 'u3' } },
    ]);

    const result = await service.getAncestors(10);

    expect(referralPathRepo.find).toHaveBeenCalled();
    expect(result).toHaveLength(2);
    expect(result[0]).toMatchObject({ ancestorId: 2, depth: 1 });
    expect(result[1]).toMatchObject({ ancestorId: 3, depth: 2 });
  });
});
