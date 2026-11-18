import { Level, UserRole } from '../common/enums';

/** 职级佣金配置种子（可后台调整的默认模板）。 */
export interface CommissionConfigSeed {
  level: Level;
  name: string;
  directRate: string;
  indirectRate: string;
  pvRequirement: number;
  enabled: boolean;
}

/** 5 级默认比例与晋升 PV 门槛。 */
export const COMMISSION_CONFIG_SEEDS: CommissionConfigSeed[] = [
  { level: Level.V1, name: 'V1 普通会员', directRate: '0.0000', indirectRate: '0.0000', pvRequirement: 0, enabled: true },
  { level: Level.V2, name: 'V2 经销商', directRate: '0.1000', indirectRate: '0.0500', pvRequirement: 0, enabled: true },
  { level: Level.V3, name: 'V3 高级经销商', directRate: '0.1500', indirectRate: '0.0800', pvRequirement: 1000, enabled: true },
  { level: Level.V4, name: 'V4 合伙人', directRate: '0.2000', indirectRate: '0.1000', pvRequirement: 5000, enabled: true },
  { level: Level.V5, name: 'V5 联合创始人', directRate: '0.2500', indirectRate: '0.1200', pvRequirement: 20000, enabled: true },
];

/** 可选奖金开关种子（默认关闭）。 */
export interface BonusConfigSeed {
  code: string;
  enabled: boolean;
  params: Record<string, unknown>;
}

export const BONUS_CONFIG_SEEDS: BonusConfigSeed[] = [
  {
    code: 'pairing',
    enabled: false,
    params: { ratio: '0.0500', cap: '10000.00', description: '对碰奖金：默认关闭' },
  },
  {
    code: 'management',
    enabled: false,
    params: { ratio: '0.0200', description: '管理奖金：默认关闭' },
  },
  {
    code: 'cooldown',
    enabled: true,
    params: { days: 7, description: '佣金冷静期天数（默认 7 天，可后台调整）' },
  },
  {
    code: 'withdrawal',
    enabled: true,
    params: {
      minAmount: '100.00',
      feeRate: '0.0100',
      autoApprove: false,
      description: '提现参数（最低提现额/手续费率/自动审核）',
    },
  },
];

/** 默认管理员账号（初始密码 admin123，生产部署后应立即修改）。 */
export const ADMIN_SEED = {
  username: 'admin',
  password: 'admin123',
  phone: null,
  email: null,
  referralCode: 'ADMIN0001',
  role: UserRole.ADMIN,
  level: Level.V1,
};
