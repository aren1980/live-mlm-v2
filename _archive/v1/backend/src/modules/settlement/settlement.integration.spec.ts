import { SettlementService } from './settlement.service';
import { CommissionEngine } from '../commission/commission.engine';
import { Order } from '../../entities/order.entity';
import { Product } from '../../entities/product.entity';
import { User } from '../../entities/user.entity';
import { Commission } from '../../entities/commission.entity';
import { Wallet } from '../../entities/wallet.entity';
import { SettlementTask } from '../../entities/settlement-task.entity';
import {
  CommissionStatus,
  CommissionType,
  Level,
  OrderStatus,
  SettlementStatus,
  UserRole,
} from '../../common/enums';

/**
 * 结算服务 × 真实佣金引擎 集成补测（QA 严过关）。
 * 不 mock CommissionEngine，交叉验证「引擎计算 → 事务落账」全链路：
 * 二级间推 + 逐层级差 + 冷静期冻结 + PV 累计 + 职级评估触发。
 */
describe('SettlementService × CommissionEngine 集成', () => {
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
  let levelService: { addPv: jest.Mock; evaluate: jest.Mock };
  let commissionRepo: { save: jest.Mock; create: jest.Mock; find: jest.Mock };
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
    levelService = { addPv: jest.fn(async () => undefined), evaluate: jest.fn(async () => null) };

    commissionRepo = { save: jest.fn(async (v: unknown) => v), create: jest.fn((v: unknown) => v), find: jest.fn() };
    walletRepo = { findOne: jest.fn(), create: jest.fn((v: unknown) => v), save: jest.fn(async (v: unknown) => v) };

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
      new CommissionEngine(),
      levelService as never,
    );
  });

  it('二级间推 + 逐层级差：真实引擎计算 4 笔佣金并落账到正确受益人', async () => {
    taskRepo.findOne.mockResolvedValue(null);
    orderRepo.findOne.mockResolvedValue({
      id: 1, userId: 100, productId: 10, totalAmount: '1000.00', totalPv: 100,
      unitPrice: '1000.00', quantity: 1, status: OrderStatus.COMPLETED,
    } as Order);
    productRepo.findOne.mockResolvedValue({ id: 10, costPrice: '1000.00' } as Product);
    userRepo.findOne.mockResolvedValue({ id: 100, role: UserRole.MEMBER, level: Level.V1 } as User);
    // 买家 V1；直接上级 V2(10%)；间接上级 V4(20%, indirect 10%)
    referralService.getAncestors.mockResolvedValue([
      { ancestorId: 2, depth: 1, level: Level.V2 },
      { ancestorId: 4, depth: 2, level: Level.V4 },
    ]);
    configRepo.find.mockResolvedValue([
      { level: Level.V1, directRate: '0.0000', indirectRate: '0.0000', enabled: true },
      { level: Level.V2, directRate: '0.1000', indirectRate: '0.0500', enabled: true },
      { level: Level.V3, directRate: '0.1500', indirectRate: '0.0800', enabled: true },
      { level: Level.V4, directRate: '0.2000', indirectRate: '0.1000', enabled: true },
      { level: Level.V5, directRate: '0.2500', indirectRate: '0.1200', enabled: true },
    ]);
    bonusConfigRepo.find.mockResolvedValue([{ code: 'cooldown', enabled: true, params: { days: 7 } }]);
    walletRepo.findOne.mockResolvedValue({
      userId: 2, balance: '0.00', frozenBalance: '0.00', totalEarned: '0.00', totalWithdrawn: '0.00',
    } as Wallet);

    const result = await service.settleOrder(1);

    expect(result.status).toBe(SettlementStatus.DONE);
    expect(result.commissions).toHaveLength(4);

    const saved = commissionRepo.save.mock.calls.map((c) => c[0] as Partial<Commission>);
    expect(saved).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ beneficiaryId: 2, type: CommissionType.DIRECT, amount: '100.00', level: 1, status: CommissionStatus.FROZEN }),
        expect.objectContaining({ beneficiaryId: 2, type: CommissionType.DIFFERENTIAL, amount: '100.00', level: 1 }),
        expect.objectContaining({ beneficiaryId: 4, type: CommissionType.INDIRECT, amount: '100.00', level: 2 }),
        expect.objectContaining({ beneficiaryId: 4, type: CommissionType.DIFFERENTIAL, amount: '100.00', level: 2 }),
      ]),
    );
    // 买家 PV 累计 + 直接上级职级评估均在同一事务内触发
    expect(levelService.addPv).toHaveBeenCalledWith(100, 100, manager);
    expect(levelService.evaluate).toHaveBeenCalledWith(2, manager);
  });

  it('V4 推 V2：直接上级同时获得一级推荐(20%)与级差(10%)，真实引擎落账', async () => {
    taskRepo.findOne.mockResolvedValue(null);
    orderRepo.findOne.mockResolvedValue({
      id: 2, userId: 100, productId: 10, totalAmount: '1000.00', totalPv: 100,
      unitPrice: '1000.00', quantity: 1, status: OrderStatus.COMPLETED,
    } as Order);
    productRepo.findOne.mockResolvedValue({ id: 10, costPrice: '1000.00' } as Product);
    userRepo.findOne.mockResolvedValue({ id: 100, role: UserRole.DISTRIBUTOR, level: Level.V2 } as User);
    referralService.getAncestors.mockResolvedValue([{ ancestorId: 4, depth: 1, level: Level.V4 }]);
    configRepo.find.mockResolvedValue([
      { level: Level.V1, directRate: '0.0000', indirectRate: '0.0000', enabled: true },
      { level: Level.V2, directRate: '0.1000', indirectRate: '0.0500', enabled: true },
      { level: Level.V3, directRate: '0.1500', indirectRate: '0.0800', enabled: true },
      { level: Level.V4, directRate: '0.2000', indirectRate: '0.1000', enabled: true },
      { level: Level.V5, directRate: '0.2500', indirectRate: '0.1200', enabled: true },
    ]);
    bonusConfigRepo.find.mockResolvedValue([{ code: 'cooldown', enabled: true, params: { days: 7 } }]);
    walletRepo.findOne.mockResolvedValue({
      userId: 4, balance: '0.00', frozenBalance: '0.00', totalEarned: '0.00', totalWithdrawn: '0.00',
    } as Wallet);

    await service.settleOrder(2);

    const saved = commissionRepo.save.mock.calls.map((c) => c[0] as Partial<Commission>);
    expect(saved).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ beneficiaryId: 4, type: CommissionType.DIRECT, amount: '200.00', rate: '0.2000' }),
        expect.objectContaining({ beneficiaryId: 4, type: CommissionType.DIFFERENTIAL, amount: '100.00', rate: '0.1000' }),
      ]),
    );
  });
});
