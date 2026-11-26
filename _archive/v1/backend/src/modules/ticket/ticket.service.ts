import { HttpStatus, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { FindOptionsWhere, Repository } from 'typeorm';

import { Ticket } from '../../entities/ticket.entity';
import { TicketReply } from '../../entities/ticket-reply.entity';
import { TicketPriority, TicketStatus, UserRole } from '../../common/enums';
import { BizException } from '../../common/exceptions/business.exception';
import { ErrorCode } from '../../common/constants/error-code.constant';
import { CreateTicketDto } from './dto/create-ticket.dto';
import { QueryTicketDto } from './dto/query-ticket.dto';
import { CreateReplyDto } from './dto/create-reply.dto';
import { UpdateTicketStatusDto } from './dto/update-ticket-status.dto';

/** 工单分页结果。 */
export interface PaginatedTickets {
  items: Ticket[];
  total: number;
  page: number;
  pageSize: number;
}

/** 工单详情（含按时间正序的回复列表）。 */
export interface TicketDetail {
  ticket: Ticket;
  replies: TicketReply[];
}

/**
 * 客服工单服务：会员提交/查询/回复，admin 查询全部/处理/关闭/回复。
 */
@Injectable()
export class TicketService {
  constructor(
    @InjectRepository(Ticket) private readonly ticketRepo: Repository<Ticket>,
    @InjectRepository(TicketReply) private readonly replyRepo: Repository<TicketReply>,
  ) {}

  /** 会员提交工单。 */
  async create(userId: number, dto: CreateTicketDto): Promise<Ticket> {
    return this.ticketRepo.save(
      this.ticketRepo.create({
        userId,
        subject: dto.subject,
        content: dto.content,
        status: TicketStatus.OPEN,
        priority: dto.priority ?? TicketPriority.MEDIUM,
      }),
    );
  }

  /** 会员查询本人工单（可按状态筛选）。 */
  async listMine(userId: number, query: QueryTicketDto): Promise<PaginatedTickets> {
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 20;

    const where: FindOptionsWhere<Ticket> = { userId };
    if (query.status) {
      where.status = query.status;
    }

    const [items, total] = await this.ticketRepo.findAndCount({
      where,
      order: { id: 'DESC' },
      skip: (page - 1) * pageSize,
      take: pageSize,
    });
    return { items, total, page, pageSize };
  }

  /** 工单详情（会员仅本人，admin 任意），含回复列表。 */
  async detail(id: number, userId: number, role: string): Promise<TicketDetail> {
    const ticket = await this.getTicket(id);
    if (role !== UserRole.ADMIN && Number(ticket.userId) !== Number(userId)) {
      throw new BizException('无权查看该工单', ErrorCode.FORBIDDEN, HttpStatus.FORBIDDEN);
    }

    const replies = await this.replyRepo.find({
      where: { ticketId: id },
      order: { id: 'ASC' },
    });

    return { ticket, replies };
  }

  /** 回复工单（会员或 admin）。已关闭工单不可继续回复。 */
  async reply(ticketId: number, userId: number, role: string, dto: CreateReplyDto): Promise<TicketReply> {
    const ticket = await this.getTicket(ticketId);
    if (role !== UserRole.ADMIN && Number(ticket.userId) !== Number(userId)) {
      throw new BizException('无权回复该工单', ErrorCode.FORBIDDEN, HttpStatus.FORBIDDEN);
    }
    if (ticket.status === TicketStatus.CLOSED) {
      throw new BizException('工单已关闭，无法回复', ErrorCode.VALIDATION_FAILED);
    }

    return this.replyRepo.save(
      this.replyRepo.create({
        ticketId,
        replierId: userId,
        replierRole: role as UserRole,
        content: dto.content,
      }),
    );
  }

  /** admin 查看全部工单（可按 userId/status/priority 筛选）。 */
  async adminList(query: QueryTicketDto): Promise<PaginatedTickets> {
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 20;

    const where: FindOptionsWhere<Ticket> = {};
    if (query.userId) {
      where.userId = query.userId;
    }
    if (query.status) {
      where.status = query.status;
    }
    if (query.priority) {
      where.priority = query.priority;
    }

    const [items, total] = await this.ticketRepo.findAndCount({
      where,
      order: { id: 'DESC' },
      skip: (page - 1) * pageSize,
      take: pageSize,
    });
    return { items, total, page, pageSize };
  }

  /** admin 处理/关闭工单。 */
  async updateStatus(id: number, dto: UpdateTicketStatusDto): Promise<Ticket> {
    const ticket = await this.getTicket(id);
    ticket.status = dto.status;
    ticket.closedAt = dto.status === TicketStatus.CLOSED ? new Date() : null;
    return this.ticketRepo.save(ticket);
  }

  private async getTicket(id: number): Promise<Ticket> {
    const ticket = await this.ticketRepo.findOne({ where: { id } });
    if (!ticket) {
      throw new BizException('工单不存在', ErrorCode.NOT_FOUND, HttpStatus.NOT_FOUND);
    }
    return ticket;
  }
}
