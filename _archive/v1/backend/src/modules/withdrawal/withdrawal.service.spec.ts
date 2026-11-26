import { WithdrawalService } from './withdrawal.service';
import { Wallet } from '../../entities/wallet.entity';
import { Withdrawal } from '../../entities/withdrawal.entity';
import { BonusConfig } from '../../entities/bonus-config.entity';
import { WithdrawalMethod, WithdrawalStatus } from '../../common/enums';
import { BizException } from '../../common/exceptions/business.exception';

describe('WithdrawalService', () => {
  let service: WithdrawalService;
  let dataSource: { transaction: jest.Mock };
  let manager: { getRepository: jest.Mock };
  let withdrawalRepo: { findOne: jest.Mock; findAndCount: jest.Mock; create: jest.Mock; save: jest.Mock };
  let bonusConfigRepo: { findOne: jest.Mock };
  let walletRepo: { findOne: jest.Mock; save: jest.Mock };
  let auditService: { log: jest.Mock };

  beforeEach(() => {
    dataSource = { transaction: jest.fn(async (cb: (m: unknown) => unknown) => cb(manager)) };
    manager = { getRepository: jest.fn() };
    withdrawalRepo = {
      findOne: jest.fn(),
      findAndCount: jest.fn(async () => [[], 0]),
      create: jest.fn((v: unknown) => v),
      save: jest.fn(async (v: unknown) => v),
    };
    bonusConfigRepo = { findOne: jest.fn() };
    walletRepo = { findOne: jest.fn(), save: jest.fn(async (v: unknown) => v) };
    auditService = { log: jest.fn() };

    manager.getRepository.mockImplementation((entity: unknown) => {
      if (entity === Wallet) return walletRepo;
      if (entity === Withdrawal) return withdrawalRepo;
      return withdrawalRepo;
    });

    service = new WithdrawalService(
      dataSource as never,
      withdrawalRepo as never,
      bonusConfigRepo as never,
      auditService as never,
    );
  });

  function config(params: Record<string, unknown> = {}): BonusConfig {
    return {
      id: 1,
      code: 'withdrawal',
      enabled: true,
      params: { minAmount: '100.00', feeRate: '0.0100', autoApprove: false, ...params },
    } as BonusConfig;
  }

  it('apply：行级锁扣减余额并创建 pending 提现记录，手续费从配置读取', async () => {
    bonusConfigRepo.findOne.mockResolvedValue(config());
    walletRepo.findOne.mockResolvedValue({
      userId: 1,
      balance: '500.00',
      frozenBalance: '0.00',
      totalEarned: '0.00',
      totalWithdrawn: '0.00',
    } as Wallet);

    const result = await service.apply(1, {
      amount: '100.00',
      method: WithdrawalMethod.BANK,
      accountInfo: '6222****1234',
    });

    expect(result.fee).toBe('1.00');
    expect(result.netAmount).toBe('99.00');
    expect(result.withdrawal.status).toBe(WithdrawalStatus.PENDING);

    const wallet = walletRepo.save.mock.calls[0][0] as Wallet;
    expect(wallet.balance).toBe('400.00');

    expect(withdrawalRepo.save).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: 1,
        amount: '100.00',
        balanceBefore: '500.00',
        balanceAfter: '400.00',
        status: WithdrawalStatus.PENDING,
      }),
    );
  });

  it('apply：金额低于最低提现额被拒绝', async () => {
    bonusConfigRepo.findOne.mockResolvedValue(config());

    await expect(
      service.apply(1, { amount: '50.00', method: WithdrawalMethod.WECHAT }),
    ).rejects.toBeInstanceOf(BizException);
    expect(dataSource.transaction).not.toHaveBeenCalled();
  });

  it('apply：余额不足被拒绝', async () => {
    bonusConfigRepo.findOne.mockResolvedValue(config());
    walletRepo.findOne.mockResolvedValue({ userId: 1, balance: '50.00' } as Wallet);

    await expect(
      service.apply(1, { amount: '100.00', method: WithdrawalMethod.ALIPAY }),
    ).rejects.toBeInstanceOf(BizException);
  });

  it('approve：pending → approved', async () => {
    withdrawalRepo.findOne.mockResolvedValue({ id: 1, userId: 1, amount: '100.00', status: WithdrawalStatus.PENDING } as Withdrawal);

    const result = await service.approve(1, 99);

    expect(result.status).toBe(WithdrawalStatus.APPROVED);
    expect(result.reviewedBy).toBe(99);
  });

  it('reject：pending → rejected 并退回余额', async () => {
    withdrawalRepo.findOne.mockResolvedValue({ id: 1, userId: 1, amount: '100.00', status: WithdrawalStatus.PENDING } as Withdrawal);
    walletRepo.findOne.mockResolvedValue({ userId: 1, balance: '0.00' } as Wallet);

    const result = await service.reject(1, 99);

    expect(result.status).toBe(WithdrawalStatus.REJECTED);
    const wallet = walletRepo.save.mock.calls[0][0] as Wallet;
    expect(wallet.balance).toBe('100.00');
  });

  it('paid：approved → paid 并累计已提现', async () => {
    withdrawalRepo.findOne.mockResolvedValue({ id: 1, userId: 1, amount: '100.00', status: WithdrawalStatus.APPROVED } as Withdrawal);
    walletRepo.findOne.mockResolvedValue({ userId: 1, balance: '0.00', totalWithdrawn: '0.00' } as Wallet);

    const result = await service.paid(1, 99);

    expect(result.status).toBe(WithdrawalStatus.PAID);
    const wallet = walletRepo.save.mock.calls[0][0] as Wallet;
    expect(wallet.totalWithdrawn).toBe('100.00');
  });
});
