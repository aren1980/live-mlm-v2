import { SettlementService } from './settlement.service';
import { Order } from '../../entities/order.entity';
import { Product } from '../../entities/product.entity';
import { User } from '../../entities/user.entity';
import { Commission } from '../../entities/commission.entity';
import { Wallet } from '../../entities/wallet.entity';
import { SettlementTask } from '../../entities/settlement-task.entity';
import { CommissionStatus, CommissionType, Level, OrderStatus, SettlementStatus, UserRole } from '../../common/enums';
import { BizException } from '../../common/exceptions/business.exception';

describe('SettlementService', () => {
  let service: SettlementService;
  let dataSource: { transaction: jest.Mock };
  let manager: { getRepository: jest.Mock };
  let taskRepo: { findOne: jest.Mock; create: jest.Mock; save: jest.Mock };
  let orderRepo: { findOne: jest.Mock };
  let productRepo: { findOne: jest.Mock };
  let userRepo: { findOne: jest.Mock };
  let configRepo: { find: jest.Mock };
  let bonusConfigRepo: { find: jest.Mock };
  let referralService: { getAncestors: jest.Mock };
  let commissionEngine: { calculate: jest.Mock };
  let levelService: { addPv: jest.Mock; evaluate: jest.Mock };
  let commissionRepo: { find: jest.Mock; create: jest.Mock; save: jest.Mock; findOne: jest.Mock };
  let walletRepo: { findOne: jest.Mock; create: jest.Mock; save: jest.Mock };

  beforeEach(() => {
    dataSource = { transaction: jest.fn(async (cb: (m: unknown) => unknown) => cb(manager)) };
    manager = { getRepository: jest.fn() };
    taskRepo = { findOne: jest.fn(), create: jest.fn((v: unknown) => v), save: jest.fn(async (v: unknown) => v) };
    orderRepo = { findOne: jest.fn() };
    productRepo = { findOne: jest.fn() };
    userRepo = { findOne: jest.fn() };
    configRepo = { find: jest.fn(async () => []) };
    bonusConfigRepo = { find: jest.fn(async () => []) };
    referralService = { getAncestors: jest.fn(async () => []) };
    commissionEngine = { calculate: jest.fn(() => []) };
    levelService = { addPv: jest.fn(async () => undefined), evaluate: jest.fn(async () => null) };

    commissionRepo = {
      find: jest.fn(),
      create: jest.fn((v: unknown) => v),
      save: jest.fn(async (v: unknown) => v),
      findOne: jest.fn(),
    };
    walletRepo = {
      findOne: jest.fn(),
      create: jest.fn((v: unknown) => v),
      save: jest.fn(async (v: unknown) => v),
    };

    manager.getRepository.mockImplementation((entity: unknown) => {
      if (entity === Commission) return commissionRepo;
      if (entity === Wallet) return walletRepo;
      return commissionRepo;
    });

    service = new SettlementService(
      dataSource as never,
      taskRepo as never,
      orderRepo as never,
      productRepo as never,
      userRepo as never,
      configRepo as never,
      bonusConfigRepo as never,
      referralService as never,
      commissionEngine as never,
      levelService as never,
    );
  });

  it('settleOrder：已结算任务幂等返回，不重复计算', async () => {
    const payload = { commissions: [{ beneficiaryId: 2, type: CommissionType.DIRECT, amount: '100.00' }] };
    taskRepo.findOne.mockResolvedValue({
      id: 9,
      orderId: 1,
      status: SettlementStatus.DONE,
      payload,
    } as unknown as SettlementTask);

    const result = await service.settleOrder(1);

    expect(result.status).toBe(SettlementStatus.DONE);
    expect(result.commissions).toHaveLength(1);
    expect(dataSource.transaction).not.toHaveBeenCalled();
    expect(commissionEngine.calculate).not.toHaveBeenCalled();
  });

  it('settleOrder：计算佣金并事务落账（冷静期冻结入 frozen_balance）', async () => {
    taskRepo.findOne.mockResolvedValue(null);
    orderRepo.findOne.mockResolvedValue({
      id: 1,
      userId: 100,
      productId: 10,
      totalAmount: '1000.00',
      totalPv: 100,
      unitPrice: '1000.00',
      quantity: 1,
      status: OrderStatus.COMPLETED,
    } as Order);
    productRepo.findOne.mockResolvedValue({ id: 10, costPrice: '1000.00' } as Product);
    userRepo.findOne.mockResolvedValue({ id: 100, role: UserRole.DISTRIBUTOR, level: Level.V2 } as User);
    referralService.getAncestors.mockResolvedValue([{ ancestorId: 2, depth: 1, level: Level.V3 }]);
    commissionEngine.calculate.mockReturnValue([
      {
        beneficiaryId: 2,
        payerId: 100,
        type: CommissionType.DIRECT,
        amount: '150.00',
        rate: '0.1500',
        pv: 100,
        level: 1,
        status: CommissionStatus.FROZEN,
      },
    ]);
    walletRepo.findOne.mockResolvedValue({
      userId: 2,
      balance: '0.00',
      frozenBalance: '0.00',
      totalEarned: '0.00',
      totalWithdrawn: '0.00',
    } as Wallet);

    const result = await service.settleOrder(1);

    expect(result.status).toBe(SettlementStatus.DONE);
    expect(commissionRepo.save).toHaveBeenCalledWith(
      expect.objectContaining({
        orderId: 1,
        beneficiaryId: 2,
        type: CommissionType.DIRECT,
        amount: '150.00',
        status: CommissionStatus.FROZEN,
      }),
    );
    expect(walletRepo.save).toHaveBeenCalled();
    const savedWallet = walletRepo.save.mock.calls[0][0] as Wallet;
    expect(savedWallet.frozenBalance).toBe('150.00');
    expect(savedWallet.totalEarned).toBe('150.00');
    expect(levelService.addPv).toHaveBeenCalledWith(100, 100, manager);
    expect(levelService.evaluate).toHaveBeenCalledWith(2, manager);
  });

  it('releaseFrozenCommissions：冷静期过后 frozen → settled，frozen_balance 转入 balance', async () => {
    bonusConfigRepo.find.mockResolvedValue([{ code: 'cooldown', enabled: true, params: { days: 7 } }]);
    const old = new Date(Date.now() - 8 * 24 * 60 * 60 * 1000);
    commissionRepo.find.mockResolvedValue([
      { id: 1, beneficiaryId: 5, amount: '100.00', status: CommissionStatus.FROZEN, settledAt: old } as Commission,
    ]);
    walletRepo.findOne.mockResolvedValue({
      userId: 5,
      balance: '0.00',
      frozenBalance: '100.00',
      totalEarned: '100.00',
      totalWithdrawn: '0.00',
    } as Wallet);

    const released = await service.releaseFrozenCommissions(new Date());

    expect(released).toBe(1);
    expect(commissionRepo.save).toHaveBeenCalledWith(
      expect.objectContaining({ status: CommissionStatus.SETTLED }),
    );
    const wallet = walletRepo.save.mock.calls[0][0] as Wallet;
    expect(wallet.frozenBalance).toBe('0.00');
    expect(wallet.balance).toBe('100.00');
  });

  it('refundOrder：冷静期内退款直接扣 frozen，status → refunded', async () => {
    orderRepo.findOne.mockResolvedValue({ id: 1 } as Order);
    commissionRepo.find.mockResolvedValue([
      { id: 1, orderId: 1, beneficiaryId: 5, amount: '100.00', status: CommissionStatus.FROZEN } as Commission,
    ]);
    walletRepo.findOne.mockResolvedValue({
      userId: 5,
      balance: '0.00',
      frozenBalance: '100.00',
      totalEarned: '100.00',
      totalWithdrawn: '0.00',
    } as Wallet);

    const result = await service.refundOrder(1);

    expect(result.refunded).toBe(1);
    expect(commissionRepo.save).toHaveBeenCalledWith(
      expect.objectContaining({ status: CommissionStatus.REFUNDED }),
    );
    const wallet = walletRepo.save.mock.calls[0][0] as Wallet;
    expect(wallet.frozenBalance).toBe('0.00');
    expect(wallet.totalEarned).toBe('0.00');
  });

  it('refundOrder：佣金已解冻则拒绝追佣（一期仅冻结期可退）', async () => {
    orderRepo.findOne.mockResolvedValue({ id: 1 } as Order);
    commissionRepo.find.mockResolvedValue([
      { id: 1, orderId: 1, beneficiaryId: 5, amount: '100.00', status: CommissionStatus.SETTLED } as Commission,
    ]);

    await expect(service.refundOrder(1)).rejects.toBeInstanceOf(BizException);
    expect(commissionRepo.save).not.toHaveBeenCalled();
  });
});
