import * as bcrypt from 'bcrypt';

import { AuthService } from './auth.service';
import { User } from '../../entities/user.entity';
import { Wallet } from '../../entities/wallet.entity';
import { Level, UserRole, UserStatus } from '../../common/enums';

jest.mock('bcrypt', () => ({
  hash: jest.fn(),
  compare: jest.fn(),
}));

describe('AuthService.SafeUser.pvTotal', () => {
  let service: AuthService;
  let userRepo: { findOne: jest.Mock };
  let walletRepo: { create: jest.Mock; save: jest.Mock };
  let jwtService: { signAsync: jest.Mock };
  let referralService: { validateReferralCode: jest.Mock; buildReferralChain: jest.Mock };
  let dataSource: { transaction: jest.Mock };
  let auditService: { log: jest.Mock };
  let manager: { getRepository: jest.Mock };
  let txUserRepo: { create: jest.Mock; save: jest.Mock };
  let txWalletRepo: { create: jest.Mock; save: jest.Mock };

  beforeEach(() => {
    userRepo = { findOne: jest.fn() };
    walletRepo = { create: jest.fn((v: unknown) => v), save: jest.fn(async (v: unknown) => v) };
    jwtService = { signAsync: jest.fn().mockResolvedValue('mock-token') };
    referralService = {
      validateReferralCode: jest.fn().mockResolvedValue(null),
      buildReferralChain: jest.fn().mockResolvedValue(undefined),
    };
    txUserRepo = { create: jest.fn((v: unknown) => v), save: jest.fn() };
    txWalletRepo = { create: jest.fn((v: unknown) => v), save: jest.fn(async (v: unknown) => v) };
    manager = {
      getRepository: jest.fn((entity: unknown) => {
        if (entity === User) return txUserRepo;
        if (entity === Wallet) return txWalletRepo;
        return txUserRepo;
      }),
    };
    dataSource = { transaction: jest.fn(async (cb: (m: unknown) => unknown) => cb(manager)) };
    auditService = { log: jest.fn() };

    service = new AuthService(
      userRepo as never,
      walletRepo as never,
      jwtService as never,
      referralService as never,
      dataSource as never,
      auditService as never,
    );
  });

  function user(overrides: Partial<User> = {}): User {
    return {
      id: 7,
      username: 'alice',
      phone: null,
      email: null,
      passwordHash: 'hashed',
      role: UserRole.MEMBER,
      referralCode: 'ABC123',
      referrerId: null,
      level: Level.V1,
      pvTotal: 0,
      status: UserStatus.ACTIVE,
      createdAt: new Date('2024-01-01T00:00:00.000Z'),
      updatedAt: new Date('2024-01-01T00:00:00.000Z'),
      ...overrides,
    } as User;
  }

  it('getProfile：返回 SafeUser 并包含 pvTotal', async () => {
    userRepo.findOne.mockResolvedValue(user({ pvTotal: 120 }));

    const result = await service.getProfile(7);

    expect(result.pvTotal).toBe(120);
    expect(result).toEqual(
      expect.objectContaining({ id: 7, username: 'alice', pvTotal: 120 }),
    );
  });

  it('login：返回 SafeUser 并包含 pvTotal', async () => {
    userRepo.findOne.mockResolvedValue(user({ pvTotal: 250 }));
    (bcrypt.compare as jest.Mock).mockResolvedValue(true);

    const result = await service.login({ identifier: 'alice', password: 'secret123' });

    expect(result.accessToken).toBe('mock-token');
    expect(result.user.pvTotal).toBe(250);
  });

  it('register：返回 SafeUser 并包含初始 pvTotal=0', async () => {
    userRepo.findOne.mockResolvedValue(null);
    (bcrypt.hash as jest.Mock).mockResolvedValue('hashed');
    txUserRepo.save.mockImplementation(async (v: User) => ({
      ...v,
      id: 1,
      createdAt: new Date('2024-01-01T00:00:00.000Z'),
    }));

    const result = await service.register({
      username: 'bob',
      password: 'secret123',
    });

    expect(result.user.pvTotal).toBe(0);
    // 确保落库的 user 显式写入 pvTotal，避免依赖 DB 默认值导致返回 undefined。
    const saved = txUserRepo.save.mock.calls[0][0] as User;
    expect(saved.pvTotal).toBe(0);
  });
});
