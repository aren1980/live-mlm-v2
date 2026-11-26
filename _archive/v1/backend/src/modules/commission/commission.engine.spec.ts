import {
  BonusConfigInput,
  CommissionAncestor,
  CommissionConfigInput,
  CommissionEngine,
  CommissionOrderInput,
} from './commission.engine';
import { CommissionStatus, CommissionType, Level, UserRole } from '../../common/enums';

/** 默认 5 级比例模板（与 seed-data 对齐）。 */
const CONFIGS: CommissionConfigInput[] = [
  { level: Level.V1, directRate: '0.0000', indirectRate: '0.0000' },
  { level: Level.V2, directRate: '0.1000', indirectRate: '0.0500' },
  { level: Level.V3, directRate: '0.1500', indirectRate: '0.0800' },
  { level: Level.V4, directRate: '0.2000', indirectRate: '0.1000' },
  { level: Level.V5, directRate: '0.2500', indirectRate: '0.1200' },
];

const NO_BONUS: BonusConfigInput[] = [
  { code: 'pairing', enabled: false, params: null },
  { code: 'management', enabled: false, params: null },
];

function order(overrides: Partial<CommissionOrderInput> = {}): CommissionOrderInput {
  return {
    userId: 100,
    role: UserRole.DISTRIBUTOR,
    level: Level.V1,
    totalAmount: '1000.00',
    totalPv: 100,
    unitPrice: '1000.00',
    costPrice: '1000.00',
    quantity: 1,
    ...overrides,
  };
}

function ancestor(ancestorId: number, depth: number, level: Level): CommissionAncestor {
  return { ancestorId, depth, level };
}

describe('CommissionEngine', () => {
  const engine = new CommissionEngine();

  it('无上级：不产生任何推荐/级差佣金', () => {
    const result = engine.calculate(order(), [], CONFIGS, NO_BONUS);
    expect(result).toHaveLength(0);
  });

  it('零售利润：下单人具备经销身份时，零售价−成本价计入本人', () => {
    const result = engine.calculate(
      order({ userId: 7, role: UserRole.MEMBER, level: Level.V2, unitPrice: '500.00', costPrice: '400.00', totalAmount: '500.00', totalPv: 10 }),
      [],
      CONFIGS,
      NO_BONUS,
    );

    expect(result).toHaveLength(1);
    expect(result[0]).toMatchObject({
      beneficiaryId: 7,
      payerId: 7,
      type: CommissionType.RETAIL,
      amount: '100.00',
      rate: '0.2000',
      pv: 10,
      level: 0,
      status: CommissionStatus.FROZEN,
    });
  });

  it('直推：一级上级按 direct_rate 获得一级推荐奖金', () => {
    // 买家 V2(10%) 与一级上级 V3 相差 5%，级差单独体现，本断言聚焦 direct。
    const result = engine.calculate(
      order({ userId: 100, role: UserRole.DISTRIBUTOR, level: Level.V2, costPrice: '1000.00' }),
      [ancestor(2, 1, Level.V3)],
      CONFIGS,
      NO_BONUS,
    );

    const direct = result.find((d) => d.type === CommissionType.DIRECT);
    expect(direct).toBeDefined();
    expect(direct).toMatchObject({
      beneficiaryId: 2,
      payerId: 100,
      amount: '150.00',
      rate: '0.1500',
      level: 1,
      status: CommissionStatus.FROZEN,
    });
  });

  it('间推：二级上级按 indirect_rate 获得二级分销奖金', () => {
    const result = engine.calculate(
      order({ userId: 100, role: UserRole.MEMBER, level: Level.V1, costPrice: '1000.00' }),
      [ancestor(2, 1, Level.V1), ancestor(3, 2, Level.V3)],
      CONFIGS,
      NO_BONUS,
    );

    const indirect = result.find((d) => d.type === CommissionType.INDIRECT);
    expect(indirect).toBeDefined();
    expect(indirect).toMatchObject({
      beneficiaryId: 3,
      payerId: 100,
      amount: '80.00',
      rate: '0.0800',
      level: 2,
    });
  });

  it('级差：上级 direct_rate − 下级 direct_rate 的差额计入上级', () => {
    const result = engine.calculate(
      order({ userId: 100, role: UserRole.DISTRIBUTOR, level: Level.V2, costPrice: '1000.00' }),
      [ancestor(2, 1, Level.V4)],
      CONFIGS,
      NO_BONUS,
    );

    const differential = result.find((d) => d.type === CommissionType.DIFFERENTIAL);
    expect(differential).toBeDefined();
    expect(differential).toMatchObject({
      beneficiaryId: 2,
      payerId: 100,
      amount: '100.00',
      rate: '0.1000',
      level: 1,
    });
  });

  it('超二级不结算：depth>2 的祖先被忽略，不产生任何佣金', () => {
    const result = engine.calculate(
      order({ userId: 100, role: UserRole.MEMBER, level: Level.V1, costPrice: '1000.00' }),
      [ancestor(2, 1, Level.V2), ancestor(3, 2, Level.V3), ancestor(9, 3, Level.V5)],
      CONFIGS,
      NO_BONUS,
    );

    expect(result.filter((d) => d.level > 2)).toHaveLength(0);
    expect(result.some((d) => d.beneficiaryId === 9)).toBe(false);
    // 一二层仍正常结算（直推 10% + 级差 10% + 间推 8% + 级差 5%）。
    expect(result).toHaveLength(4);
  });

  it('可选奖金默认关闭：不产生 pairing/management 佣金', () => {
    const result = engine.calculate(
      order({ userId: 100, role: UserRole.MEMBER, level: Level.V1, costPrice: '1000.00' }),
      [ancestor(2, 1, Level.V2), ancestor(3, 2, Level.V3)],
      CONFIGS,
      NO_BONUS,
    );

    expect(result.some((d) => d.type === CommissionType.PAIRING)).toBe(false);
    expect(result.some((d) => d.type === CommissionType.MANAGEMENT)).toBe(false);
  });

  it('可选奖金开启：pairing 按比例+封顶，management 按比例计提', () => {
    const bonuses: BonusConfigInput[] = [
      { code: 'pairing', enabled: true, params: { ratio: '0.0500', cap: '40.00' } },
      { code: 'management', enabled: true, params: { ratio: '0.0200' } },
    ];
    const result = engine.calculate(
      order({ userId: 100, role: UserRole.MEMBER, level: Level.V1, costPrice: '1000.00' }),
      [ancestor(2, 1, Level.V2), ancestor(3, 2, Level.V3)],
      CONFIGS,
      bonuses,
    );

    const pairing = result.find((d) => d.type === CommissionType.PAIRING);
    expect(pairing).toMatchObject({ beneficiaryId: 2, amount: '40.00', rate: '0.0500' });

    const management = result.find((d) => d.type === CommissionType.MANAGEMENT);
    expect(management).toMatchObject({ beneficiaryId: 3, amount: '20.00', rate: '0.0200' });
  });
});
