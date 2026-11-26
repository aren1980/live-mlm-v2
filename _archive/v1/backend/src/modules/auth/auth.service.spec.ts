import { DataSource } from 'typeorm';

import { AuthService, SafeUser } from './auth.service';
import { User } from '../../entities/user.entity';
import { Wallet } from '../../entities/wallet.entity';
import { ReferralService } from '../referral/referral.service';
import { UserRole } from '../../common/enums';
import { BizException } from '../../common/exceptions/business.exception';
import { ErrorCode } from '../../common/constants/error-code.constant';

jest.mock('bcrypt', () => ({
  hash: jest.fn().mockResolvedValue('hashed_password'),
  compare: jest.fn().mockResolvedValue(true),
}));

describe('AuthService', () => {
  let service: AuthService;
  let userRepo: { findOne: jest.Mock };
  let walletRepo: { save: jest.Mock; create: jest.Mock };
  let jwtService: { signAsync: jest.Mock };
  let referralService: { validateReferralCode: jest.Mock; buildReferralChain: jest.Mock };
  let dataSource: { transaction: jest.Mock };
  let auditService: { log: jest.Mock };

  beforeEach(() => {
    userRepo = { findOne: jest.fn() };
    walletRepo = { save: jest.fn(), create: jest.fn((value: unknown) => value) };
    jwtService = { signAsync: jest.fn().mockResolvedValue('jwt-token') };
    referralService = {
      validateReferralCode: jest.fn(),
      buildReferralChain: jest.fn().mockResolvedValue(undefined),
    };
    dataSource = { transaction: jest.fn() };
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

  it('注册：创建用户 + 钱包，并写入推荐闭包链', async () => {
    userRepo.findOne.mockResolvedValue(null);
    referralService.validateReferralCode.mockResolvedValue({ id: 5, referrerId: 3 } as User);

    const userTxRepo = {
      create: jest.fn((value: unknown) => value),
      save: jest.fn(async (value: Partial<User>) => ({ ...value, id: 10 }) as User),
    };
    const walletTxRepo = {
      create: jest.fn((value: unknown) => value),
      save: jest.fn(async (value: unknown) => value),
    };
    const manager = {
      getRepository: jest.fn((entity: unknown) => (entity === User ? userTxRepo : walletTxRepo)),
    };
    dataSource.transaction.mockImplementation(async (callback: (m: unknown) => Promise<User>) =>
      callback(manager),
    );

    const result = await service.register({
      username: 'alice',
      phone: '13800138000',
      email: 'alice@example.com',
      password: 'secret123',
      referrerCode: 'ABCD1234',
    });

    expect(referralService.validateReferralCode).toHaveBeenCalledWith('ABCD1234');
    expect(userTxRepo.save).toHaveBeenCalledTimes(1);

    const savedUser = userTxRepo.save.mock.calls[0][0] as Partial<User>;
    expect(savedUser.username).toBe('alice');
    expect(savedUser.passwordHash).toBe('hashed_password');
    expect(savedUser.referrerId).toBe(5);
    expect(savedUser.role).toBe(UserRole.MEMBER);
    expect(walletTxRepo.save).toHaveBeenCalledWith(expect.objectContaining({ userId: 10, balance: '0.00' }));
    expect(referralService.buildReferralChain).toHaveBeenCalledWith(manager, 10, 5);

    expect(result.accessToken).toBe('jwt-token');
    expect(result.user.username).toBe('alice');
    expect((result.user as SafeUser).referralCode).toBeDefined();
  });

  it('注册：邀请码无效时抛出业务异常', async () => {
    userRepo.findOne.mockResolvedValue(null);
    referralService.validateReferralCode.mockResolvedValue(null);

    await expect(
      service.register({ username: 'bob', password: 'secret123', referrerCode: 'BADCODE' }),
    ).rejects.toBeInstanceOf(BizException);

    try {
      await service.register({ username: 'bob', password: 'secret123', referrerCode: 'BADCODE' });
    } catch (error) {
      const bizError = error as BizException;
      expect(bizError.getResponse()).toMatchObject({ code: ErrorCode.INVALID_REFERRER_CODE });
    }
  });
});
