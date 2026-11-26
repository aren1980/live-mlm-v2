import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { RiskBlacklist } from '../../entities/risk-blacklist.entity';
import { User } from '../../entities/user.entity';
import { RiskService } from './risk.service';
import { RiskController } from './risk.controller';

/** 风控模块（P1 骨架）。 */
@Module({
  imports: [TypeOrmModule.forFeature([RiskBlacklist, User])],
  controllers: [RiskController],
  providers: [RiskService],
  exports: [RiskService],
})
export class RiskModule {}
