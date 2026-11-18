import { HttpStatus, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

import { CommissionConfig } from '../../entities/commission-config.entity';
import { BonusConfig } from '../../entities/bonus-config.entity';
import { Level } from '../../common/enums';
import { BizException } from '../../common/exceptions/business.exception';
import { ErrorCode } from '../../common/constants/error-code.constant';
import { UpdateCommissionConfigDto } from './dto/update-commission-config.dto';
import { UpdateBonusConfigDto } from './dto/update-bonus-config.dto';

/** 全部系统配置。 */
export interface SystemConfigs {
  commissionConfigs: CommissionConfig[];
  bonusConfigs: BonusConfig[];
}

/**
 * 系统设置服务（admin 专用）：读取/更新职级佣金配置与奖金参数配置。
 * 配置项复用 commission_configs 与 bonus_configs 两张表，不新增存储。
 */
@Injectable()
export class SystemConfigService {
  constructor(
    @InjectRepository(CommissionConfig) private readonly commissionConfigRepo: Repository<CommissionConfig>,
    @InjectRepository(BonusConfig) private readonly bonusConfigRepo: Repository<BonusConfig>,
  ) {}

  /** 读取全部配置。 */
  async getAll(): Promise<SystemConfigs> {
    const [commissionConfigs, bonusConfigs] = await Promise.all([
      this.commissionConfigRepo.find({ order: { id: 'ASC' } }),
      this.bonusConfigRepo.find({ order: { id: 'ASC' } }),
    ]);
    return { commissionConfigs, bonusConfigs };
  }

  /** 更新某职级的佣金比例/门槛/启用状态。 */
  async updateCommission(level: Level, dto: UpdateCommissionConfigDto): Promise<CommissionConfig> {
    const config = await this.commissionConfigRepo.findOne({ where: { level } });
    if (!config) {
      throw new BizException('职级配置不存在', ErrorCode.CONFIG_NOT_FOUND, HttpStatus.NOT_FOUND);
    }

    if (dto.name !== undefined) config.name = dto.name;
    if (dto.directRate !== undefined) config.directRate = dto.directRate;
    if (dto.indirectRate !== undefined) config.indirectRate = dto.indirectRate;
    if (dto.pvRequirement !== undefined) config.pvRequirement = dto.pvRequirement;
    if (dto.enabled !== undefined) config.enabled = dto.enabled;

    return this.commissionConfigRepo.save(config);
  }

  /** 更新某奖金/参数配置（冷静期天数、提现参数、对碰/管理奖金）。 */
  async updateBonus(code: string, dto: UpdateBonusConfigDto): Promise<BonusConfig> {
    const config = await this.bonusConfigRepo.findOne({ where: { code } });
    if (!config) {
      throw new BizException('参数配置不存在', ErrorCode.CONFIG_NOT_FOUND, HttpStatus.NOT_FOUND);
    }

    if (dto.enabled !== undefined) config.enabled = dto.enabled;
    if (dto.params !== undefined) config.params = dto.params;

    return this.bonusConfigRepo.save(config);
  }
}
