import { Controller, Get, Param, ParseIntPipe, Post, Query } from '@nestjs/common';

import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { MessageService } from './message.service';
import { QueryMessageDto } from './dto/query-message.dto';

/** 消息路由（全局前缀 /api 下）。 */
@Controller('messages')
export class MessageController {
  constructor(private readonly messageService: MessageService) {}

  @Get()
  list(@CurrentUser('sub') userId: number, @Query() query: QueryMessageDto) {
    return this.messageService.list(userId, query);
  }

  @Get('unread-count')
  unreadCount(@CurrentUser('sub') userId: number) {
    return this.messageService.unreadCount(userId);
  }

  @Post(':id/read')
  markRead(@CurrentUser('sub') userId: number, @Param('id', ParseIntPipe) id: number) {
    return this.messageService.markRead(id, userId);
  }

  @Post('read-all')
  readAll(@CurrentUser('sub') userId: number) {
    return this.messageService.readAll(userId);
  }
}
