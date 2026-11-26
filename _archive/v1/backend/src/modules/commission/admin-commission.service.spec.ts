import { AdminCommissionService } from './admin-commission.service';
import { Commission } from '../../entities/commission.entity';
import { Wallet } from '../../entities/wallet.entity';
import { CommissionStatus, CommissionType } from '../../common/enums';
import { BizException } from '../../common/exceptions/business.exception';

describe('AdminCommissionService', () => {
  let commissionRepo: {
    findAndCount: jest.Mock;
    findOne: jest.Mock;
    save: jest.Mock;
    createQueryBuilder: jest.Mock;
  };
  let walletRepo: { findOne: jest.Mock; save: jest.Mock };
  let dataSource: { transaction: jest.Mock };
  let service: AdminCommissionService;

  beforeEach(() => {
    commissionRepo = {
      findAndCount: jest.fn(),
      findOne: jest.fn(),
      save: jest.fn(),
      createQueryBuilder: jest.fn(),
    };
    walletRepo = { findOne: jest.fn(), save: jest.fn() };
    dataSource = { transaction: jest.fn() };
    service = new AdminCommissionService(
      commissionRepo as never,
      walletRepo as never,
      dataSource as never,
    );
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
      status: CommissionStatus.FROZEN,
      settledAt: new Date('2024-01-01T00:00:00.000Z'),
      ...overrides,
    } as Commission;
  }

  it('list：admin 按筛选条件分页查询并关联受益人', async () => {
    const items = [commission()];
    commissionRepo.findAndCount.mockResolvedValue([items, 1]);

    const result = await service.list({ page: 1, pageSize: 20, status: CommissionStatus.FROZEN });

    expect(commissionRepo.findAndCount).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { status: CommissionStatus.FROZEN },
        relations: { beneficiary: true, payer: true },
      }),
    );
    expect(result.total).toBe(1);
  });

  it('stats：按状态与类型分组汇总', async () => {
    const builder = {
      select: jest.fn().mockReturnThis(),
      addSelect: jest.fn().mockReturnThis(),
      groupBy: jest.fn().mockReturnThis(),
      getRawMany: jest.fn(),
    };
    commissionRepo.createQueryBuilder.mockReturnValue(builder);
    builder.getRawMany
      .mockResolvedValueOnce([
        { status: 'settled', cnt: 2, amt: '30.00' },
        { status: 'frozen', cnt: 1, amt: '10.00' },
        { status: 'refunded', cnt: 1, amt: '5.00' },
      ])
      .mockResolvedValueOnce([{ type: 'direct', cnt: 3, amt: '40.00' }]);

    const stats = await service.stats();

    expect(stats.totalReleased).toBe('30.00');
    expect(stats.totalFrozen).toBe('10.00');
    expect(stats.totalRefunded).toBe('5.00');
    expect(stats.byType).toEqual([{ type: 'direct', count: 3, amount: '40.00' }]);
  });

  it('release：冻结佣金转为已结算，钱包冻结余额转入可提现余额', async () => {
    const frozen = commission({ status: CommissionStatus.FROZEN, amount: '10.00' });
    const wallet = {
      userId: 7,
      balance: '0.00',
      frozenBalance: '10.00',
      totalEarned: '10.00',
      totalWithdrawn: '0.00',
    } as Wallet;
    const manager = {
      getRepository: jest.fn((entity: unknown) => (entity === Commission ? commissionRepo : walletRepo)),
    };
    dataSource.transaction.mockImplementation(async (cb: (m: typeof manager) => Promise<unknown>) => cb(manager));

    commissionRepo.findOne.mockResolvedValue(frozen);
    commissionRepo.save.mockResolvedValue({ ...frozen, status: CommissionStatus.SETTLED });
    walletRepo.findOne.mockResolvedValue(wallet);
    walletRepo.save.mockResolvedValue(wallet);

    const result = await service.release(1);

    expect(result.status).toBe(CommissionStatus.SETTLED);
    expect(wallet.frozenBalance).toBe('0.00');
    expect(wallet.balance).toBe('10.00');
    expect(walletRepo.save).toHaveBeenCalled();
  });

  it('release：非冻结佣金不可解冻', async () => {
    const settled = commission({ status: CommissionStatus.SETTLED });
    const manager = {
      getRepository: jest.fn(() => commissionRepo),
    };
    dataSource.transaction.mockImplementation(async (cb: (m: typeof manager) => Promise<unknown>) => cb(manager));
    commissionRepo.findOne.mockResolvedValue(settled);

    await expect(service.release(1)).rejects.toBeInstanceOf(BizException);
  });
});
