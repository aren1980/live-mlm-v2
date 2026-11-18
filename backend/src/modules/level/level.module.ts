import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { User } from '../../entities/user.entity';
import { ReferralPath } from '../../entities/referral-path.entity';
import { CommissionConfig } from '../../entities/commission-config.entity';
import { PromotionRecord } from '../../entities/promotion-record.entity';
import { LevelService } from './level.service';

/** 职级管理模块。 */
@Module({
  imports: [TypeOrmModule.forFeature([User, ReferralPath, CommissionConfig, PromotionRecord])],
  providers: [LevelService],
  exports: [LevelService],
})
export class LevelModule {}
