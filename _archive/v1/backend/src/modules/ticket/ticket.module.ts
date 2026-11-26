import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { Ticket } from '../../entities/ticket.entity';
import { TicketReply } from '../../entities/ticket-reply.entity';
import { TicketService } from './ticket.service';
import { TicketController } from './ticket.controller';
import { AdminTicketController } from './admin-ticket.controller';

/** 客服工单模块。 */
@Module({
  imports: [TypeOrmModule.forFeature([Ticket, TicketReply])],
  controllers: [TicketController, AdminTicketController],
  providers: [TicketService],
  exports: [TicketService],
})
export class TicketModule {}
