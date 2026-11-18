import { Body, Controller, Get, Param, Put } from '@nestjs/common';

import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Level, UserRole } from '../../common/enums';
import { SystemConfigService } from './config.service';
import { UpdateCommissionConfigDto } from './dto/update-commission-config.dto';
import { UpdateBonusConfigDto } from './dto/update-bonus-config.dto';

/** 系统设置路由（全局前缀 /api 下），仅 admin 可访问。 */
@Controller('admin/configs')
@Roles(UserRole.ADMIN)
export class SystemConfigController {
  constructor(private readonly systemConfigService: SystemConfigService) {}

  @Get()
  getAll() {
    return this.systemConfigService.getAll();
  }

  @Put('commission/:level')
  updateCommission(
    @CurrentUser('sub') adminId: number,
    @Param('level') level: Level,
    @Body() dto: UpdateCommissionConfigDto,
  ) {
    return this.systemConfigService.updateCommission(level, dto, adminId);
  }

  @Put('bonus/:code')
  updateBonus(
    @CurrentUser('sub') adminId: number,
    @Param('code') code: string,
    @Body() dto: UpdateBonusConfigDto,
  ) {
    return this.systemConfigService.updateBonus(code, dto, adminId);
  }
}
