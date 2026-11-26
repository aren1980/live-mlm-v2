import { CommissionService } from './commission.service';
import { Commission } from '../../entities/commission.entity';
import { CommissionStatus, CommissionType } from '../../common/enums';

describe('CommissionService', () => {
  let service: CommissionService;
  let commissionRepo: { findAndCount: jest.Mock };

  beforeEach(() => {
    commissionRepo = { findAndCount: jest.fn() };
    service = new CommissionService(commissionRepo as never);
  });

  function commission(overrides: Partial<Commission> = {}): Commission {
    return {
      id: 1,
      orderId: 10,
      beneficiaryId: 7,
      payerId: 8,
      type: CommissionType.DIRECT,
      amount: '12.50',
      rate: '0.0500',
      pv: 100,
      level: 1,
      status: CommissionStatus.SETTLED,
      settledAt: new Date('2024-01-01T00:00:00.000Z'),
      ...overrides,
    } as Commission;
  }

  it('list：会员仅按 beneficiaryId 过滤并返回分页结构', async () => {
    const items = [commission()];
    commissionRepo.findAndCount.mockResolvedValue([items, 1]);

    const result = await service.list(7, 'member', { page: 1, pageSize: 20 });

    expect(commissionRepo.findAndCount).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { beneficiaryId: 7 },
        skip: 0,
        take: 20,
      }),
    );
    expect(result).toEqual({ items, total: 1, page: 1, pageSize: 20 });
  });

  it('list：admin 不附加本人过滤，可查全部', async () => {
    commissionRepo.findAndCount.mockResolvedValue([[], 0]);

    await service.list(99, 'admin', { page: 2, pageSize: 10 });

    expect(commissionRepo.findAndCount).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {},
        skip: 10,
        take: 10,
      }),
    );
  });

  it('list：按 status 筛选会合入 where 条件', async () => {
    commissionRepo.findAndCount.mockResolvedValue([[], 0]);

    await service.list(7, 'member', { status: CommissionStatus.FROZEN });

    expect(commissionRepo.findAndCount).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { beneficiaryId: 7, status: CommissionStatus.FROZEN },
      }),
    );
  });

  it('list：page/pageSize 缺省值兜底为 1/20', async () => {
    commissionRepo.findAndCount.mockResolvedValue([[], 0]);

    const result = await service.list(7, 'member', {});

    expect(result.page).toBe(1);
    expect(result.pageSize).toBe(20);
    expect(commissionRepo.findAndCount).toHaveBeenCalledWith(
      expect.objectContaining({ skip: 0, take: 20 }),
    );
  });
});
