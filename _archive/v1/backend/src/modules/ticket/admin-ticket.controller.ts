import { Body, Controller, Get, Param, ParseIntPipe, Patch, Post, Query } from '@nestjs/common';

import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { UserRole } from '../../common/enums';
import { TicketService } from './ticket.service';
import { QueryTicketDto } from './dto/query-ticket.dto';
import { CreateReplyDto } from './dto/create-reply.dto';
import { UpdateTicketStatusDto } from './dto/update-ticket-status.dto';

/** 客服工单管理路由（全局前缀 /api 下），仅 admin 可访问。 */
@Controller('admin/tickets')
@Roles(UserRole.ADMIN)
export class AdminTicketController {
  constructor(private readonly ticketService: TicketService) {}

  @Get()
  list(@Query() query: QueryTicketDto) {
    return this.ticketService.adminList(query);
  }

  @Patch(':id/status')
  updateStatus(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdateTicketStatusDto) {
    return this.ticketService.updateStatus(id, dto);
  }

  @Post(':id/replies')
  reply(
    @CurrentUser('sub') adminId: number,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: CreateReplyDto,
  ) {
    return this.ticketService.reply(id, adminId, UserRole.ADMIN, dto);
  }
}
