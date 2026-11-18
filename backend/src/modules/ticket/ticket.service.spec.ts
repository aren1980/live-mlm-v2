import { TicketService } from './ticket.service';
import { Ticket } from '../../entities/ticket.entity';
import { TicketReply } from '../../entities/ticket-reply.entity';
import { TicketPriority, TicketStatus, UserRole } from '../../common/enums';
import { BizException } from '../../common/exceptions/business.exception';

describe('TicketService', () => {
  let service: TicketService;
  let ticketRepo: { findOne: jest.Mock; findAndCount: jest.Mock; create: jest.Mock; save: jest.Mock };
  let replyRepo: { find: jest.Mock; create: jest.Mock; save: jest.Mock };

  beforeEach(() => {
    ticketRepo = {
      findOne: jest.fn(),
      findAndCount: jest.fn(async () => [[], 0]),
      create: jest.fn((v: unknown) => v),
      save: jest.fn(async (v: unknown) => v),
    };
    replyRepo = {
      find: jest.fn(async () => []),
      create: jest.fn((v: unknown) => v),
      save: jest.fn(async (v: unknown) => v),
    };
    service = new TicketService(ticketRepo as never, replyRepo as never);
  });

  function ticket(overrides: Partial<Ticket> = {}): Ticket {
    return {
      id: 1,
      userId: 10,
      subject: '问题',
      content: '内容',
      status: TicketStatus.OPEN,
      priority: TicketPriority.MEDIUM,
      createdAt: new Date(),
      updatedAt: new Date(),
      closedAt: null,
      ...overrides,
    } as Ticket;
  }

  it('create：创建 open 工单并默认中优先级', async () => {
    const result = await service.create(10, { subject: '问题', content: '内容' });

    expect(ticketRepo.create).toHaveBeenCalledWith(
      expect.objectContaining({ userId: 10, status: TicketStatus.OPEN, priority: TicketPriority.MEDIUM }),
    );
    expect(result.status).toBe(TicketStatus.OPEN);
  });

  it('detail：admin 可查看任意工单并返回回复', async () => {
    ticketRepo.findOne.mockResolvedValue(ticket());
    replyRepo.find.mockResolvedValue([{ id: 1, ticketId: 1, content: '回复' } as TicketReply]);

    const result = await service.detail(1, 99, UserRole.ADMIN);

    expect(result.ticket.id).toBe(1);
    expect(result.replies).toHaveLength(1);
  });

  it('detail：非本人会员无权查看', async () => {
    ticketRepo.findOne.mockResolvedValue(ticket({ userId: 10 }));

    await expect(service.detail(1, 11, UserRole.MEMBER)).rejects.toBeInstanceOf(BizException);
  });

  it('reply：已关闭工单不可回复', async () => {
    ticketRepo.findOne.mockResolvedValue(ticket({ status: TicketStatus.CLOSED }));

    await expect(service.reply(1, 10, UserRole.MEMBER, { content: '再回复' })).rejects.toBeInstanceOf(
      BizException,
    );
  });

  it('reply：会员回复本人工单，记录会员角色', async () => {
    ticketRepo.findOne.mockResolvedValue(ticket());

    const result = await service.reply(1, 10, UserRole.MEMBER, { content: '追加说明' });

    expect(replyRepo.create).toHaveBeenCalledWith(
      expect.objectContaining({ ticketId: 1, replierId: 10, replierRole: UserRole.MEMBER }),
    );
    expect(result.replierRole).toBe(UserRole.MEMBER);
  });

  it('updateStatus：关闭时写入 closedAt', async () => {
    const t = ticket();
    ticketRepo.findOne.mockResolvedValue(t);

    const result = await service.updateStatus(1, { status: TicketStatus.CLOSED });

    expect(result.status).toBe(TicketStatus.CLOSED);
    expect(result.closedAt).toBeInstanceOf(Date);
  });
});
