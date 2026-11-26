import { SettlementService } from './settlement.service';
import { Order } from '../../entities/order.entity';
import { Product } from '../../entities/product.entity';
import { User } from '../../entities/user.entity';
import { Commission } from '../../entities/commission.entity';
import { Wallet } from '../../entities/wallet.entity';
import { SettlementTask } from '../../entities/settlement-task.entity';
import { CommissionStatus, Level, OrderStatus, SettlementStatus, UserRole } from '../../common/enums';

/**
 * 结算服务边界补测（QA 严过关）。
 * 聚焦：并发唯一冲突兜底、冷静期解冻边界（恰好到期/未到期/无 settledAt）、
 * 退款无佣金、退款 totalEarned 负值 clamp、重复退款幂等。
 */
describe('SettlementService 边界补测', () => {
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
  let commissionRepo: { find: jest.Mock; create: jest.Mock; save: jest.Mock };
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

  it('settleOrder：并发抢占任务时唯一冲突(23505)返回 RUNNING 而不结算、不抛错', async () => {
    taskRepo.findOne.mockResolvedValue(null);
    const dupErr = Object.assign(new Error('duplicate key'), { code: '23505' });
    taskRepo.save.mockRejectedValueOnce(dupErr);

    const result = await service.settleOrder(1);

    expect(result.status).toBe(SettlementStatus.RUNNING);
    expect(result.commissions).toEqual([]);
    expect(commissionEngine.calculate).not.toHaveBeenCalled();
    expect(dataSource.transaction).not.toHaveBeenCalled();
  });

  it('settleOrder：唯一冲突之外的非 23505 错误应继续向上抛出', async () => {
    taskRepo.findOne.mockResolvedValue(null);
    taskRepo.save.mockRejectedValueOnce(Object.assign(new Error('db down'), { code: '08006' }));

    await expect(service.settleOrder(1)).rejects.toThrow('db down');
  });

  it('releaseFrozenCommissions：恰好到达冷静期边界(<=cutoff)才解冻，未到期与无 settledAt 不解冻', async () => {
    bonusConfigRepo.find.mockResolvedValue([{ code: 'cooldown', enabled: true, params: { days: 7 } }]);
    const now = new Date('2024-01-15T00:00:00.000Z');
    const day = 24 * 60 * 60 * 1000;
    const exactlyDue = new Date(now.getTime() - 7 * day); // 恰好 7 天 → 应解冻
    const notDue = new Date(now.getTime() - 6 * day); // 6 天 → 不解冻
    commissionRepo.find.mockResolvedValue([
      { id: 1, beneficiaryId: 5, amount: '100.00', status: CommissionStatus.FROZEN, settledAt: exactlyDue } as Commission,
      { id: 2, beneficiaryId: 5, amount: '50.00', status: CommissionStatus.FROZEN, settledAt: notDue } as Commission,
      { id: 3, beneficiaryId: 6, amount: '30.00', status: CommissionStatus.FROZEN, settledAt: null } as Commission,
    ]);
    walletRepo.findOne.mockResolvedValue({
      userId: 5,
      balance: '0.00',
      frozenBalance: '150.00',
      totalEarned: '150.00',
      totalWithdrawn: '0.00',
    } as Wallet);

    const released = await service.releaseFrozenCommissions(now);

    expect(released).toBe(1);
    const savedWallets = walletRepo.save.mock.calls.map((c) => c[0] as Wallet);
    // 仅解冻金额 100，其余 50 仍冻结
    expect(savedWallets[0].frozenBalance).toBe('50.00');
    expect(savedWallets[0].balance).toBe('100.00');
  });

  it('refundOrder：订单无任何佣金时返回 refunded=0 且不抛错', async () => {
    orderRepo.findOne.mockResolvedValue({ id: 1 } as Order);
    commissionRepo.find.mockResolvedValue([]);

    const result = await service.refundOrder(1);

    expect(result.refunded).toBe(0);
    expect(walletRepo.save).not.toHaveBeenCalled();
  });

  it('refundOrder：totalEarned 扣减为负时 clamp 到 0.00', async () => {
    orderRepo.findOne.mockResolvedValue({ id: 1 } as Order);
    commissionRepo.find.mockResolvedValue([
      { id: 1, orderId: 1, beneficiaryId: 5, amount: '100.00', status: CommissionStatus.FROZEN } as Commission,
    ]);
    walletRepo.findOne.mockResolvedValue({
      userId: 5,
      balance: '0.00',
      frozenBalance: '100.00',
      totalEarned: '50.00',
      totalWithdrawn: '0.00',
    } as Wallet);

    const result = await service.refundOrder(1);

    expect(result.refunded).toBe(1);
    const wallet = walletRepo.save.mock.calls[0][0] as Wallet;
    expect(wallet.frozenBalance).toBe('0.00');
    expect(wallet.totalEarned).toBe('0.00');
  });

  it('refundOrder：重复退款幂等（已 refunded 的佣金不再二次扣减）', async () => {
    orderRepo.findOne.mockResolvedValue({ id: 1 } as Order);
    commissionRepo.find.mockResolvedValue([
      { id: 1, orderId: 1, beneficiaryId: 5, amount: '100.00', status: CommissionStatus.REFUNDED } as Commission,
    ]);

    const result = await service.refundOrder(1);

    expect(result.refunded).toBe(0);
    expect(walletRepo.save).not.toHaveBeenCalled();
  });

  it('settleOrder：已完成订单正常结算时，冻结佣金与钱包 totalEarned 均入账（回归）', async () => {
    taskRepo.findOne.mockResolvedValue(null);
    orderRepo.findOne.mockResolvedValue({
      id: 1, userId: 100, productId: 10, totalAmount: '1000.00', totalPv: 100,
      unitPrice: '1000.00', quantity: 1, status: OrderStatus.COMPLETED,
    } as Order);
    productRepo.findOne.mockResolvedValue({ id: 10, costPrice: '1000.00' } as Product);
    userRepo.findOne.mockResolvedValue({ id: 100, role: UserRole.DISTRIBUTOR, level: Level.V2 } as User);
    referralService.getAncestors.mockResolvedValue([{ ancestorId: 2, depth: 1, level: Level.V3 }]);
    commissionEngine.calculate.mockReturnValue([
      {
        beneficiaryId: 2, payerId: 100, type: 'direct', amount: '150.00',
        rate: '0.1500', pv: 100, level: 1, status: CommissionStatus.FROZEN,
      },
    ]);
    walletRepo.findOne.mockResolvedValue({
      userId: 2, balance: '0.00', frozenBalance: '0.00', totalEarned: '0.00', totalWithdrawn: '0.00',
    } as Wallet);

    const result = await service.settleOrder(1);

    expect(result.status).toBe(SettlementStatus.DONE);
    expect(levelService.addPv).toHaveBeenCalledWith(100, 100, manager);
    expect(levelService.evaluate).toHaveBeenCalledWith(2, manager);
  });
});
