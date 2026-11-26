import { Body, Controller, Get, Post } from '@nestjs/common';

import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { UserRole } from '../../common/enums';
import { RiskService } from './risk.service';
import { MarkBlacklistDto } from './dto/mark-blacklist.dto';

/** 风控路由（P1 骨架，全局前缀 /api 下），仅 admin。 */
@Controller('risk')
export class RiskController {
  constructor(private readonly riskService: RiskService) {}

  @Get('blacklist')
  @Roles(UserRole.ADMIN)
  list() {
    return this.riskService.list();
  }

  @Post('blacklist')
  @Roles(UserRole.ADMIN)
  mark(@CurrentUser('sub') adminId: number, @Body() dto: MarkBlacklistDto) {
    return this.riskService.markBlacklist(dto.userId, dto.reason ?? null, adminId);
  }
}
