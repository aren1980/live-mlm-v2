import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Query,
} from '@nestjs/common';

import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { UserRole } from '../../common/enums';
import { AdminService } from './admin.service';
import { AdminUserQueryDto } from './dto/admin-user-query.dto';
import { AdminUpdateUserDto } from './dto/admin-update-user.dto';

/** 管理后台路由（全局前缀 /api 下），仅 admin 可访问。 */
@Controller('admin')
@Roles(UserRole.ADMIN)
export class AdminController {
  constructor(private readonly adminService: AdminService) {}

  @Get('users')
  listUsers(@Query() query: AdminUserQueryDto) {
    return this.adminService.list(query);
  }

  @Get('users/:id')
  userDetail(@Param('id', ParseIntPipe) id: number) {
    return this.adminService.detail(id);
  }

  @Patch('users/:id')
  updateUser(
    @CurrentUser('sub') adminId: number,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: AdminUpdateUserDto,
  ) {
    return this.adminService.update(id, dto, adminId);
  }

  @Get('users/:id/team')
  userTeam(@Param('id', ParseIntPipe) id: number) {
    return this.adminService.team(id);
  }

  @Get('dashboard/stats')
  dashboardStats() {
    return this.adminService.dashboardStats();
  }

  @Get('dashboard/analytics')
  dashboardAnalytics() {
    return this.adminService.dashboardAnalytics();
  }
}
