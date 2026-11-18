import { AdminPermissionService } from './admin-permission.service';
import { User } from '../../entities/user.entity';
import { Wallet } from '../../entities/wallet.entity';
import { Level, UserRole, UserStatus } from '../../common/enums';
import { BizException } from '../../common/exceptions/business.exception';

jest.mock('bcrypt', () => ({
  hash: jest.fn().mockResolvedValue('hashed_password'),
}));

describe('AdminPermissionService', () => {
  let service: AdminPermissionService;
  let dataSource: { transaction: jest.Mock };
  let userRepo: { findOne: jest.Mock; findAndCount: jest.Mock; save: jest.Mock };
  let auditService: { log: jest.Mock };

  beforeEach(() => {
    dataSource = { transaction: jest.fn() };
    userRepo = {
      findOne: jest.fn(),
      findAndCount: jest.fn(async () => [[], 0]),
      save: jest.fn(async (v: unknown) => v),
    };
    auditService = { log: jest.fn() };

    service = new AdminPermissionService(
      dataSource as never,
      userRepo as never,
      auditService as never,
    );
  });

  function adminUser(overrides: Partial<User> = {}): User {
    return {
      id: 1,
      username: 'admin',
      phone: null,
      email: null,
      passwordHash: 'hash',
      role: UserRole.ADMIN,
      referralCode: 'ADMIN0001',
      referrerId: null,
      level: Level.V1,
      pvTotal: 0,
      status: UserStatus.ACTIVE,
      remark: null,
      createdAt: new Date(),
      updatedAt: new Date(),
      ...overrides,
    } as User;
  }

  it('list：固定 role=admin 并分页查询', async () => {
    userRepo.findAndCount.mockResolvedValue([[adminUser()], 1]);

    const result = await service.list({ page: 1, pageSize: 20 });

    expect(userRepo.findAndCount).toHaveBeenCalledWith(
      expect.objectContaining({ where: [{ role: UserRole.ADMIN }], skip: 0, take: 20 }),
    );
    expect(result.items).toHaveLength(1);
  });

  it('create：用户名冲突时抛业务异常', async () => {
    userRepo.findOne.mockResolvedValue(adminUser());

    await expect(
      service.create({ username: 'admin', password: '123456' }, 99),
    ).rejects.toBeInstanceOf(BizException);
  });

  it('create：事务内创建管理员与钱包，并写审计日志', async () => {
    userRepo.findOne.mockResolvedValue(null);
    const userTxRepo = {
      create: jest.fn((v: unknown) => v),
      save: jest.fn(async (v: Partial<User>) => ({ ...v, id: 10 }) as User),
    };
    const walletTxRepo = {
      create: jest.fn((v: unknown) => v),
      save: jest.fn(async (v: unknown) => v),
    };
    const manager = {
      getRepository: jest.fn((entity: unknown) => (entity === User ? userTxRepo : walletTxRepo)),
    };
    dataSource.transaction.mockImplementation(async (cb: (m: unknown) => Promise<User>) => cb(manager));

    const result = await service.create({ username: 'root', password: '123456', phone: '13800000000' }, 99);

    expect(userTxRepo.save).toHaveBeenCalled();
    expect(walletTxRepo.save).toHaveBeenCalledWith(expect.objectContaining({ userId: 10, balance: '0.00' }));
    expect(auditService.log).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'admin_create', module: 'admin' }),
    );
    expect(result.username).toBe('root');
  });

  it('updateStatus：不能禁用自己', async () => {
    await expect(
      service.updateStatus(99, { status: UserStatus.FROZEN }, 99),
    ).rejects.toBeInstanceOf(BizException);
  });

  it('updateStatus：禁用其他管理员并写审计日志', async () => {
    userRepo.findOne.mockResolvedValue(adminUser({ id: 2, status: UserStatus.ACTIVE }));

    const result = await service.updateStatus(2, { status: UserStatus.FROZEN }, 1);

    expect(result.status).toBe(UserStatus.FROZEN);
    expect(auditService.log).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'admin_disable', adminId: 1 }),
    );
  });

  it('resetPassword：重算哈希并写审计日志', async () => {
    userRepo.findOne.mockResolvedValue(adminUser({ id: 2 }));

    const result = await service.resetPassword(2, { password: 'newpass123' }, 1);

    expect(result.username).toBe('admin');
    expect(userRepo.save).toHaveBeenCalledWith(expect.objectContaining({ passwordHash: 'hashed_password' }));
    expect(auditService.log).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'admin_reset_password', adminId: 1 }),
    );
  });
});
