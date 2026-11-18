import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { ReferralPath } from '../../entities/referral-path.entity';
import { User } from '../../entities/user.entity';
import { ReferralService } from './referral.service';
import { ReferralController } from './referral.controller';
import { AdminNetworkController } from './admin-network.controller';

/** 层级关系模块（合规核心），导出服务与 TypeOrmModule 供 AuthModule 等复用。 */
@Module({
  imports: [TypeOrmModule.forFeature([ReferralPath, User])],
  controllers: [ReferralController, AdminNetworkController],
  providers: [ReferralService],
  exports: [ReferralService, TypeOrmModule],
})
export class ReferralModule {}
