import {
  BonusConfigInput,
  CommissionAncestor,
  CommissionConfigInput,
  CommissionEngine,
  CommissionOrderInput,
} from './commission.engine';
import { CommissionStatus, CommissionType, Level, UserRole } from '../../common/enums';

/**
 * 佣金引擎边界与精度补测（QA 严过关）。
 * 聚焦：金额精度（decimal.js 四舍五入到分）、负级差、缺失配置兜底、
 * 负差价不产生零售利润、可选奖金无目标/回退目标、数量>1 的零售利润率。
 */
const CONFIGS: CommissionConfigInput[] = [
  { level: Level.V1, directRate: '0.0000', indirectRate: '0.0000' },
  { level: Level.V2, directRate: '0.1000', indirectRate: '0.0500' },
  { level: Level.V3, directRate: '0.1500', indirectRate: '0.0800' },
  { level: Level.V4, directRate: '0.2000', indirectRate: '0.1000' },
  { level: Level.V5, directRate: '0.2500', indirectRate: '0.1200' },
];

const NO_BONUS: BonusConfigInput[] = [];

function order(overrides: Partial<CommissionOrderInput> = {}): CommissionOrderInput {
  return {
    userId: 100,
    role: UserRole.MEMBER,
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

describe('CommissionEngine 边界与精度补测', () => {
  const engine = new CommissionEngine();

  it('金额精度：小数单价×数量 全程 decimal.js，比例/金额四舍五入正确', () => {
    // 单价 33.33 × 3 = 99.99；零售差价 (33.33-20.00)*3 = 39.99，利润率 39.99/99.99 = 0.3999
    const result = engine.calculate(
      order({
        role: UserRole.DISTRIBUTOR,
        level: Level.V1,
        totalAmount: '99.99',
        totalPv: 30,
        unitPrice: '33.33',
        costPrice: '20.00',
        quantity: 3,
      }),
      [ancestor(2, 1, Level.V3)],
      CONFIGS,
      NO_BONUS,
    );

    const retail = result.find((d) => d.type === CommissionType.RETAIL);
    const direct = result.find((d) => d.type === CommissionType.DIRECT);
    const differential = result.find((d) => d.type === CommissionType.DIFFERENTIAL);

    expect(retail).toMatchObject({ beneficiaryId: 100, amount: '39.99', rate: '0.3999', level: 0 });
    // 99.99 × 15% = 14.9985 → 四舍五入到 15.00
    expect(direct).toMatchObject({ beneficiaryId: 2, amount: '15.00', rate: '0.1500', level: 1 });
    expect(differential).toMatchObject({ beneficiaryId: 2, amount: '15.00', rate: '0.1500', level: 1 });
    // 所有金额必须是 2 位小数、比例 4 位小数的字符串
    for (const d of result) {
      expect(d.amount).toMatch(/^\d+\.\d{2}$/);
      expect(d.rate).toMatch(/^\d+\.\d{4}$/);
    }
  });

  it('金额精度：半分以下四舍五入到分（0.05 × 10% = 0.005 → 0.01）', () => {
    const result = engine.calculate(
      order({ totalAmount: '0.05', unitPrice: '0.05', totalPv: 1 }),
      [ancestor(2, 1, Level.V2)],
      CONFIGS,
      NO_BONUS,
    );
    const direct = result.find((d) => d.type === CommissionType.DIRECT);
    expect(direct?.amount).toBe('0.01');
  });

  it('极小销售额：0.01 × 10% 四舍五入为 0.00 时，不产生 0 元佣金明细', () => {
    const result = engine.calculate(
      order({ totalAmount: '0.01', unitPrice: '0.01', totalPv: 1 }),
      [ancestor(2, 1, Level.V2)],
      CONFIGS,
      NO_BONUS,
    );
    expect(result).toHaveLength(0);
    expect(result.some((d) => d.amount === '0.00')).toBe(false);
  });

  it('负级差：下级职级高于上级时，不产生级差，仅保留一级推荐', () => {
    // 买家 V5(25%)，一级上级 V2(10%) → diff = 10%-25% < 0 → 无级差
    const result = engine.calculate(
      order({ role: UserRole.DISTRIBUTOR, level: Level.V5, costPrice: '1000.00' }),
      [ancestor(2, 1, Level.V2)],
      CONFIGS,
      NO_BONUS,
    );

    expect(result.some((d) => d.type === CommissionType.DIFFERENTIAL)).toBe(false);
    const direct = result.find((d) => d.type === CommissionType.DIRECT);
    expect(direct).toMatchObject({ beneficiaryId: 2, amount: '100.00', rate: '0.1000' });
  });

  it('缺失职级配置：按 0 比例兜底，不抛错、不产生佣金', () => {
    const partialConfigs: CommissionConfigInput[] = [
      { level: Level.V1, directRate: '0.0000', indirectRate: '0.0000' },
      { level: Level.V2, directRate: '0.1000', indirectRate: '0.0500' },
    ];
    const result = engine.calculate(
      order({ role: UserRole.MEMBER, level: Level.V1, costPrice: '1000.00' }),
      [ancestor(9, 1, Level.V5)], // V5 不在 partialConfigs 中
      partialConfigs,
      NO_BONUS,
    );
    expect(result).toHaveLength(0);
  });

  it('负差价：成本价高于零售价时，不产生零售利润', () => {
    const result = engine.calculate(
      order({
        role: UserRole.DISTRIBUTOR,
        level: Level.V1,
        unitPrice: '100.00',
        costPrice: '120.00',
        totalAmount: '100.00',
      }),
      [],
      CONFIGS,
      NO_BONUS,
    );
    expect(result.some((d) => d.type === CommissionType.RETAIL)).toBe(false);
    expect(result).toHaveLength(0);
  });

  it('V1 会员（非经销商）无零售利润', () => {
    const result = engine.calculate(
      order({ role: UserRole.MEMBER, level: Level.V1, unitPrice: '100.00', costPrice: '50.00', totalAmount: '100.00' }),
      [],
      CONFIGS,
      NO_BONUS,
    );
    expect(result).toHaveLength(0);
  });

  it('数量>1：零售利润率 = 差价/零售价，与单件口径一致', () => {
    const result = engine.calculate(
      order({
        role: UserRole.DISTRIBUTOR,
        level: Level.V1,
        unitPrice: '100.00',
        costPrice: '80.00',
        totalAmount: '200.00',
        totalPv: 20,
        quantity: 2,
      }),
      [],
      CONFIGS,
      NO_BONUS,
    );
    const retail = result.find((d) => d.type === CommissionType.RETAIL);
    expect(retail).toMatchObject({ amount: '40.00', rate: '0.2000', level: 0 });
  });

  it('可选奖金：启用 pairing 但无任何祖先时不产生（目标缺失兜底）', () => {
    const bonuses: BonusConfigInput[] = [
      { code: 'pairing', enabled: true, params: { ratio: '0.0500', cap: '40.00' } },
    ];
    const result = engine.calculate(order(), [], CONFIGS, bonuses);
    expect(result).toHaveLength(0);
  });

  it('可选奖金：management 在缺少二级上级时回退到一级上级', () => {
    const bonuses: BonusConfigInput[] = [
      { code: 'management', enabled: true, params: { ratio: '0.0200' } },
    ];
    const result = engine.calculate(
      order({ role: UserRole.MEMBER, level: Level.V1, costPrice: '1000.00' }),
      [ancestor(2, 1, Level.V2)],
      CONFIGS,
      bonuses,
    );
    const management = result.find((d) => d.type === CommissionType.MANAGEMENT);
    expect(management).toMatchObject({ beneficiaryId: 2, amount: '20.00', rate: '0.0200', level: 1 });
  });

  it('二级间推 + 逐层级差（直接 V2、间接 V4、买家 V1）金额逐项核对', () => {
    // direct(V2): 10% = 100；differential1(V2): 10%-0% = 100
    // indirect(V4): indirect_rate 10% = 100；differential2(V4): direct_rate 20% - direct(V2) 10% = 100
    const result = engine.calculate(
      order({ role: UserRole.MEMBER, level: Level.V1, costPrice: '1000.00' }),
      [ancestor(2, 1, Level.V2), ancestor(4, 2, Level.V4)],
      CONFIGS,
      NO_BONUS,
    );

    expect(result).toHaveLength(4);
    expect(result.find((d) => d.type === CommissionType.DIRECT)).toMatchObject({
      beneficiaryId: 2, amount: '100.00', rate: '0.1000', level: 1,
    });
    expect(result.find((d) => d.type === CommissionType.DIFFERENTIAL && d.level === 1)).toMatchObject({
      beneficiaryId: 2, amount: '100.00', rate: '0.1000',
    });
    expect(result.find((d) => d.type === CommissionType.INDIRECT)).toMatchObject({
      beneficiaryId: 4, amount: '100.00', rate: '0.1000', level: 2,
    });
    expect(result.find((d) => d.type === CommissionType.DIFFERENTIAL && d.level === 2)).toMatchObject({
      beneficiaryId: 4, amount: '100.00', rate: '0.1000',
    });
  });

  it('V4 推 V2：一级推荐(20%) + 级差(20%-10%) 分别入账（引擎口径与设计一致）', () => {
    const result = engine.calculate(
      order({ role: UserRole.DISTRIBUTOR, level: Level.V2, costPrice: '1000.00' }),
      [ancestor(4, 1, Level.V4)],
      CONFIGS,
      NO_BONUS,
    );
    expect(result.find((d) => d.type === CommissionType.DIRECT)).toMatchObject({
      beneficiaryId: 4, amount: '200.00', rate: '0.2000', level: 1,
    });
    expect(result.find((d) => d.type === CommissionType.DIFFERENTIAL)).toMatchObject({
      beneficiaryId: 4, amount: '100.00', rate: '0.1000', level: 1,
    });
  });

  it('超二级阻断：depth>2 祖先被完全忽略，且 status 固定为 frozen', () => {
    const result = engine.calculate(
      order({ role: UserRole.MEMBER, level: Level.V1, costPrice: '1000.00' }),
      [ancestor(2, 1, Level.V2), ancestor(3, 2, Level.V3), ancestor(9, 3, Level.V5)],
      CONFIGS,
      NO_BONUS,
    );
    expect(result.some((d) => d.beneficiaryId === 9)).toBe(false);
    for (const d of result) {
      expect(d.status).toBe(CommissionStatus.FROZEN);
    }
  });
});
