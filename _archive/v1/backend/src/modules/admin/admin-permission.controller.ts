import { Body, Controller, Get, Param, ParseIntPipe, Patch, Post, Query } from '@nestjs/common';

import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { UserRole } from '../../common/enums';
import { AuditService } from '../audit/audit.service';
import { QueryAuditLogDto } from '../audit/dto/query-audit-log.dto';
import { AdminPermissionService } from './admin-permission.service';
import { QueryAdminDto } from './dto/query-admin.dto';
import { CreateAdminDto } from './dto/create-admin.dto';
import { UpdateAdminStatusDto } from './dto/update-admin-status.dto';
import { ResetPasswordDto } from './dto/reset-password.dto';

/** 权限管理路由（全局前缀 /api 下），仅 admin 可访问。 */
@Controller('admin')
@Roles(UserRole.ADMIN)
export class AdminPermissionController {
  constructor(
    private readonly adminPermissionService: AdminPermissionService,
    private readonly auditService: AuditService,
  ) {}

  @Get('admins')
  listAdmins(@Query() query: QueryAdminDto) {
    return this.adminPermissionService.list(query);
  }

  @Post('admins')
  createAdmin(@CurrentUser('sub') adminId: number, @Body() dto: CreateAdminDto) {
    return this.adminPermissionService.create(dto, adminId);
  }

  @Patch('admins/:id/status')
  updateAdminStatus(
    @CurrentUser('sub') adminId: number,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateAdminStatusDto,
  ) {
    return this.adminPermissionService.updateStatus(id, dto, adminId);
  }

  @Post('admins/:id/reset-password')
  resetPassword(
    @CurrentUser('sub') adminId: number,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: ResetPasswordDto,
  ) {
    return this.adminPermissionService.resetPassword(id, dto, adminId);
  }

  @Get('audit-logs')
  listAuditLogs(@Query() query: QueryAuditLogDto) {
    return this.auditService.list(query);
  }
}
