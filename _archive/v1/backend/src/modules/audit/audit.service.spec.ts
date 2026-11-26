import { AuditService } from './audit.service';
import { AuditLog } from '../../entities/audit-log.entity';
import { AuditAction } from '../../common/constants/audit-action.constant';

describe('AuditService', () => {
  let auditRepo: { findAndCount: jest.Mock; create: jest.Mock; save: jest.Mock };
  let service: AuditService;

  beforeEach(() => {
    auditRepo = {
      findAndCount: jest.fn(async () => [[], 0]),
      create: jest.fn((v: unknown) => v),
      save: jest.fn(async (v: unknown) => v),
    };
    service = new AuditService(auditRepo as never);
  });

  it('log：写入审计日志并补齐默认 description/ip', async () => {
    await service.log({ adminId: 1, action: AuditAction.LOGIN, module: 'auth' });

    expect(auditRepo.create).toHaveBeenCalledWith(
      expect.objectContaining({
        adminId: 1,
        action: 'login',
        module: 'auth',
        description: '',
        ip: null,
      }),
    );
    expect(auditRepo.save).toHaveBeenCalled();
  });

  it('list：映射 adminName 并返回分页结构', async () => {
    auditRepo.findAndCount.mockResolvedValue([
      [
        {
          id: 1,
          adminId: 2,
          action: 'login',
          module: 'auth',
          description: '管理员登录',
          ip: null,
          createdAt: new Date('2024-01-01T00:00:00.000Z'),
          admin: { username: 'admin' },
        } as unknown as AuditLog,
      ],
      1,
    ]);

    const result = await service.list({ page: 1, pageSize: 20 });

    expect(result.total).toBe(1);
    expect(result.items[0].adminName).toBe('admin');
    expect(auditRepo.findAndCount).toHaveBeenCalledWith(
      expect.objectContaining({ where: {}, skip: 0, take: 20 }),
    );
  });
});
