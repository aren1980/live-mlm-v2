import { SystemConfigService } from './config.service';
import { CommissionConfig } from '../../entities/commission-config.entity';
import { BonusConfig } from '../../entities/bonus-config.entity';
import { Level } from '../../common/enums';
import { BizException } from '../../common/exceptions/business.exception';

describe('SystemConfigService', () => {
  let commissionConfigRepo: { find: jest.Mock; findOne: jest.Mock; save: jest.Mock };
  let bonusConfigRepo: { find: jest.Mock; findOne: jest.Mock; save: jest.Mock };
  let auditService: { log: jest.Mock };
  let service: SystemConfigService;

  beforeEach(() => {
    commissionConfigRepo = { find: jest.fn(), findOne: jest.fn(), save: jest.fn() };
    bonusConfigRepo = { find: jest.fn(), findOne: jest.fn(), save: jest.fn() };
    auditService = { log: jest.fn() };
    service = new SystemConfigService(
      commissionConfigRepo as never,
      bonusConfigRepo as never,
      auditService as never,
    );
  });

  function config(overrides: Partial<CommissionConfig> = {}): CommissionConfig {
    return {
      id: 1,
      level: Level.V2,
      name: 'V2 经销商',
      directRate: '0.1000',
      indirectRate: '0.0500',
      pvRequirement: 0,
      enabled: true,
      ...overrides,
    } as CommissionConfig;
  }

  function bonus(overrides: Partial<BonusConfig> = {}): BonusConfig {
    return {
      id: 1,
      code: 'cooldown',
      enabled: true,
      params: { days: 7 },
      ...overrides,
    } as BonusConfig;
  }

  it('getAll：返回职级与参数配置', async () => {
    const c = config();
    const b = bonus();
    commissionConfigRepo.find.mockResolvedValue([c]);
    bonusConfigRepo.find.mockResolvedValue([b]);

    const result = await service.getAll();

    expect(result.commissionConfigs).toEqual([c]);
    expect(result.bonusConfigs).toEqual([b]);
  });

  it('updateCommission：找到配置后合并字段并保存', async () => {
    const c = config();
    commissionConfigRepo.findOne.mockResolvedValue(c);
    commissionConfigRepo.save.mockResolvedValue({ ...c, directRate: '0.1500' });

    const result = await service.updateCommission(Level.V2, { directRate: '0.1500' });

    expect(result.directRate).toBe('0.1500');
    expect(commissionConfigRepo.save).toHaveBeenCalled();
  });

  it('updateCommission：配置不存在时抛业务异常', async () => {
    commissionConfigRepo.findOne.mockResolvedValue(null);

    await expect(service.updateCommission(Level.V5, { enabled: false })).rejects.toBeInstanceOf(
      BizException,
    );
  });

  it('updateBonus：更新冷静期天数', async () => {
    const b = bonus();
    bonusConfigRepo.findOne.mockResolvedValue(b);
    bonusConfigRepo.save.mockResolvedValue({ ...b, params: { days: 15 } });

    const result = await service.updateBonus('cooldown', { params: { days: 15 } });

    expect(result.params).toEqual({ days: 15 });
  });

  it('updateBonus：配置不存在时抛业务异常', async () => {
    bonusConfigRepo.findOne.mockResolvedValue(null);

    await expect(service.updateBonus('nope', { enabled: false })).rejects.toBeInstanceOf(BizException);
  });
});
