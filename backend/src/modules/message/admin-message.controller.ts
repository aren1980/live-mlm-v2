import { Body, Controller, Get, Post, Query } from '@nestjs/common';

import { Roles } from '../../common/decorators/roles.decorator';
import { UserRole } from '../../common/enums';
import { MessageService } from './message.service';
import { QueryMessageDto } from './dto/query-message.dto';
import { CreateMessageDto } from './dto/create-message.dto';

/** 消息管理路由（全局前缀 /api 下），仅 admin 可访问。 */
@Controller('admin/messages')
@Roles(UserRole.ADMIN)
export class AdminMessageController {
  constructor(private readonly messageService: MessageService) {}

  @Get()
  list(@Query() query: QueryMessageDto) {
    return this.messageService.adminList(query);
  }

  @Post()
  create(@Body() dto: CreateMessageDto) {
    return this.messageService.create(dto);
  }
}
