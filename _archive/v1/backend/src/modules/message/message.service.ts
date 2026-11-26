import { HttpStatus, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { FindOptionsWhere, IsNull, Repository } from 'typeorm';

import { Message } from '../../entities/message.entity';
import { User } from '../../entities/user.entity';
import { MessageType } from '../../common/enums';
import { BizException } from '../../common/exceptions/business.exception';
import { ErrorCode } from '../../common/constants/error-code.constant';
import { QueryMessageDto } from './dto/query-message.dto';
import { CreateMessageDto } from './dto/create-message.dto';

/** 会员消息分页结果（含未读数）。 */
export interface PaginatedMessages {
  items: Message[];
  total: number;
  page: number;
  pageSize: number;
  unreadCount: number;
}

/** 管理员消息分页结果。 */
export interface PaginatedAdminMessages {
  items: Message[];
  total: number;
  page: number;
  pageSize: number;
}

/** 当前用户可见消息的查询条件（个人通知 + 全体公告）。 */
function visibleWhere(userId: number): FindOptionsWhere<Message>[] {
  return [{ userId }, { userId: IsNull() }];
}

/**
 * 消息服务：会员查询本人可见消息（通知 + 公告）、未读数、已读标记；
 * admin 可查看全部并发布公告/通知。
 */
@Injectable()
export class MessageService {
  constructor(
    @InjectRepository(Message) private readonly messageRepo: Repository<Message>,
    @InjectRepository(User) private readonly userRepo: Repository<User>,
  ) {}

  /** 当前用户消息列表（分页 + 未读数）。 */
  async list(userId: number, query: QueryMessageDto): Promise<PaginatedMessages> {
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 20;

    const where: FindOptionsWhere<Message>[] = visibleWhere(userId).map((cond) =>
      query.type ? { ...cond, type: query.type } : cond,
    );

    const [items, total, unreadCount] = await Promise.all([
      this.messageRepo.find({
        where,
        order: { id: 'DESC' },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.messageRepo.count({ where }),
      this.messageRepo.count({ where: where.map((cond) => ({ ...cond, isRead: false })) }),
    ]);

    return { items, total, page, pageSize, unreadCount };
  }

  /** 当前用户未读消息数。 */
  async unreadCount(userId: number): Promise<{ count: number }> {
    const count = await this.messageRepo.count({
      where: visibleWhere(userId).map((cond) => ({ ...cond, isRead: false })),
    });
    return { count };
  }

  /** 标记单条消息已读（仅限本人可见消息）。 */
  async markRead(id: number, userId: number): Promise<Message> {
    const message = await this.messageRepo.findOne({ where: { id } });
    if (!message) {
      throw new BizException('消息不存在', ErrorCode.NOT_FOUND, HttpStatus.NOT_FOUND);
    }
    if (message.userId !== null && Number(message.userId) !== Number(userId)) {
      throw new BizException('无权操作该消息', ErrorCode.FORBIDDEN, HttpStatus.FORBIDDEN);
    }
    message.isRead = true;
    return this.messageRepo.save(message);
  }

  /** 全部标记已读。 */
  async readAll(userId: number): Promise<{ updated: number }> {
    const result = await this.messageRepo
      .createQueryBuilder()
      .update()
      .set({ isRead: true })
      .where('is_read = false')
      .andWhere('(user_id = :userId OR user_id IS NULL)', { userId })
      .execute();
    return { updated: result.affected ?? 0 };
  }

  /** admin 查看全部消息（可按 userId/type 筛选）。 */
  async adminList(query: QueryMessageDto): Promise<PaginatedAdminMessages> {
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 20;

    const where: FindOptionsWhere<Message> = {};
    if (query.userId) {
      where.userId = query.userId;
    }
    if (query.type) {
      where.type = query.type;
    }

    const [items, total] = await this.messageRepo.findAndCount({
      where,
      order: { id: 'DESC' },
      skip: (page - 1) * pageSize,
      take: pageSize,
    });
    return { items, total, page, pageSize };
  }

  /** 发布公告/通知。公告面向全体（userId 置空）；通知必须指定接收用户。 */
  async create(dto: CreateMessageDto): Promise<Message> {
    let userId: number | null = null;
    if (dto.type === MessageType.NOTIFICATION) {
      if (!dto.userId) {
        throw new BizException('通知必须指定接收用户', ErrorCode.VALIDATION_FAILED);
      }
      const user = await this.userRepo.findOne({ where: { id: dto.userId } });
      if (!user) {
        throw new BizException('用户不存在', ErrorCode.USER_NOT_FOUND, HttpStatus.NOT_FOUND);
      }
      userId = user.id;
    }

    return this.messageRepo.save(
      this.messageRepo.create({
        userId,
        type: dto.type,
        title: dto.title,
        content: dto.content,
        isRead: false,
      }),
    );
  }
}
