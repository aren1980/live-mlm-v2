import { Controller, Get, Param, Query } from '@nestjs/common';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { ReferralService } from './referral.service';
import { TeamTreeQueryDto } from './dto/query-referral.dto';

/** 层级关系路由（全局前缀 /api 下）。 */
@Controller('referral')
export class ReferralController {
  constructor(private readonly referralService: ReferralService) {}

  @Get('ancestors')
  ancestors(@CurrentUser('sub') userId: number) {
    return this.referralService.getAncestors(userId);
  }

  @Get('descendants')
  descendants(@CurrentUser('sub') userId: number) {
    return this.referralService.getDescendants(userId);
  }

  @Get('team-tree')
  teamTree(@CurrentUser('sub') userId: number, @Query() query: TeamTreeQueryDto) {
    return this.referralService.getTeamTree(userId, query.maxDepth ?? 2);
  }

  @Get('code/:code')
  validateCode(@Param('code') code: string) {
    return this.referralService.checkReferralCode(code);
  }
}
