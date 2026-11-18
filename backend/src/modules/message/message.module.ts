import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { Message } from '../../entities/message.entity';
import { User } from '../../entities/user.entity';
import { MessageService } from './message.service';
import { MessageController } from './message.controller';
import { AdminMessageController } from './admin-message.controller';

/** 消息/公告模块。 */
@Module({
  imports: [TypeOrmModule.forFeature([Message, User])],
  controllers: [MessageController, AdminMessageController],
  providers: [MessageService],
  exports: [MessageService],
})
export class MessageModule {}
