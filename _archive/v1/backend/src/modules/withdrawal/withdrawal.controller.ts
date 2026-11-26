import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Post,
  Query,
} from '@nestjs/common';

import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { UserRole } from '../../common/enums';
import { JwtPayload } from '../../common/types/jwt-payload.interface';
import { WithdrawalService } from './withdrawal.service';
import { ApplyWithdrawalDto } from './dto/apply-withdrawal.dto';
import { QueryWithdrawalDto } from './dto/query-withdrawal.dto';

/** 提现路由（全局前缀 /api 下）。申请/查询需登录，审核/打款仅 admin。 */
@Controller('withdrawals')
export class WithdrawalController {
  constructor(private readonly withdrawalService: WithdrawalService) {}

  @Post()
  apply(@CurrentUser('sub') userId: number, @Body() dto: ApplyWithdrawalDto) {
    return this.withdrawalService.apply(userId, dto);
  }

  @Get()
  list(@CurrentUser() user: JwtPayload, @Query() query: QueryWithdrawalDto) {
    return this.withdrawalService.list(user.sub, user.role, query);
  }

  @Get(':id')
  findOne(@CurrentUser() user: JwtPayload, @Param('id', ParseIntPipe) id: number) {
    return this.withdrawalService.findOne(id, user.sub, user.role);
  }

  @Post(':id/approve')
  @Roles(UserRole.ADMIN)
  approve(@CurrentUser('sub') adminId: number, @Param('id', ParseIntPipe) id: number) {
    return this.withdrawalService.approve(id, adminId);
  }

  @Post(':id/reject')
  @Roles(UserRole.ADMIN)
  reject(@CurrentUser('sub') adminId: number, @Param('id', ParseIntPipe) id: number) {
    return this.withdrawalService.reject(id, adminId);
  }

  @Post(':id/paid')
  @Roles(UserRole.ADMIN)
  paid(@CurrentUser('sub') adminId: number, @Param('id', ParseIntPipe) id: number) {
    return this.withdrawalService.paid(id, adminId);
  }
}
