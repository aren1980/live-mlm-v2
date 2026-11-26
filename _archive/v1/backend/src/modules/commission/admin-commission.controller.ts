import { Controller, Get, Param, ParseIntPipe, Post, Query } from '@nestjs/common';

import { Roles } from '../../common/decorators/roles.decorator';
import { UserRole } from '../../common/enums';
import { AdminCommissionService } from './admin-commission.service';
import { AdminQueryCommissionDto } from './dto/admin-query-commission.dto';

/** 佣金发放管理路由（全局前缀 /api 下），仅 admin 可访问。 */
@Controller('admin/commissions')
@Roles(UserRole.ADMIN)
export class AdminCommissionController {
  constructor(private readonly adminCommissionService: AdminCommissionService) {}

  @Get()
  list(@Query() query: AdminQueryCommissionDto) {
    return this.adminCommissionService.list(query);
  }

  @Get('stats')
  stats() {
    return this.adminCommissionService.stats();
  }

  @Post(':id/release')
  release(@Param('id', ParseIntPipe) id: number) {
    return this.adminCommissionService.release(id);
  }
}
