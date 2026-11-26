import { Body, Controller, Get, Param, ParseIntPipe, Post, Query } from '@nestjs/common';

import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { JwtPayload } from '../../common/types/jwt-payload.interface';
import { TicketService } from './ticket.service';
import { CreateTicketDto } from './dto/create-ticket.dto';
import { QueryTicketDto } from './dto/query-ticket.dto';
import { CreateReplyDto } from './dto/create-reply.dto';

/** 会员工单路由（全局前缀 /api 下）。 */
@Controller('tickets')
export class TicketController {
  constructor(private readonly ticketService: TicketService) {}

  @Post()
  create(@CurrentUser('sub') userId: number, @Body() dto: CreateTicketDto) {
    return this.ticketService.create(userId, dto);
  }

  @Get()
  listMine(@CurrentUser('sub') userId: number, @Query() query: QueryTicketDto) {
    return this.ticketService.listMine(userId, query);
  }

  @Get(':id')
  detail(
    @CurrentUser() user: JwtPayload,
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.ticketService.detail(id, user.sub, user.role);
  }

  @Post(':id/replies')
  reply(
    @CurrentUser() user: JwtPayload,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: CreateReplyDto,
  ) {
    return this.ticketService.reply(id, user.sub, user.role, dto);
  }
}
