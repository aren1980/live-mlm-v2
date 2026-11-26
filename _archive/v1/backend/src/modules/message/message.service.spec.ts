import { MessageService } from './message.service';
import { Message } from '../../entities/message.entity';
import { MessageType } from '../../common/enums';
import { BizException } from '../../common/exceptions/business.exception';

describe('MessageService', () => {
  let service: MessageService;
  let messageRepo: {
    find: jest.Mock;
    count: jest.Mock;
    findOne: jest.Mock;
    save: jest.Mock;
    findAndCount: jest.Mock;
    create: jest.Mock;
    createQueryBuilder: jest.Mock;
  };
  let userRepo: { findOne: jest.Mock };

  beforeEach(() => {
    messageRepo = {
      find: jest.fn(async () => []),
      count: jest.fn(async () => 0),
      findOne: jest.fn(),
      save: jest.fn(async (v: unknown) => v),
      findAndCount: jest.fn(async () => [[], 0]),
      create: jest.fn((v: unknown) => v),
      createQueryBuilder: jest.fn(),
    };
    userRepo = { findOne: jest.fn() };
    service = new MessageService(messageRepo as never, userRepo as never);
  });

  it('list：返回本人通知与全体公告，并统计未读数', async () => {
    messageRepo.find.mockResolvedValue([
      { id: 2, userId: 1, type: MessageType.NOTIFICATION, isRead: false } as Message,
    ]);
    messageRepo.count.mockResolvedValueOnce(1).mockResolvedValueOnce(1);

    const result = await service.list(1, { page: 1, pageSize: 20 });

    expect(result.items).toHaveLength(1);
    expect(result.total).toBe(1);
    expect(result.unreadCount).toBe(1);
  });

  it('markRead：公告与本人通知可标记已读', async () => {
    messageRepo.findOne.mockResolvedValue({
      id: 3,
      userId: null,
      type: MessageType.ANNOUNCEMENT,
      isRead: false,
    } as Message);

    const result = await service.markRead(3, 1);

    expect(result.isRead).toBe(true);
    expect(messageRepo.save).toHaveBeenCalled();
  });

  it('markRead：非本人通知无权标记', async () => {
    messageRepo.findOne.mockResolvedValue({
      id: 4,
      userId: 2,
      type: MessageType.NOTIFICATION,
      isRead: false,
    } as Message);

    await expect(service.markRead(4, 1)).rejects.toBeInstanceOf(BizException);
  });

  it('create：通知必须指定接收用户', async () => {
    await expect(
      service.create({ type: MessageType.NOTIFICATION, title: 'x', content: 'y' }),
    ).rejects.toBeInstanceOf(BizException);
  });

  it('create：公告 userId 置空并落库', async () => {
    const result = await service.create({
      type: MessageType.ANNOUNCEMENT,
      title: '公告',
      content: '内容',
    });

    expect(messageRepo.create).toHaveBeenCalledWith(
      expect.objectContaining({ userId: null, type: MessageType.ANNOUNCEMENT }),
    );
    expect(result).toMatchObject({ userId: null });
  });

  it('readAll：通过 QueryBuilder 批量标记已读', async () => {
    const update = { set: jest.fn(), where: jest.fn(), andWhere: jest.fn(), execute: jest.fn() };
    update.set.mockReturnValue(update);
    update.where.mockReturnValue(update);
    update.andWhere.mockReturnValue(update);
    update.execute.mockResolvedValue({ affected: 2 });
    messageRepo.createQueryBuilder.mockReturnValue({ update: () => update });

    const result = await service.readAll(1);

    expect(result.updated).toBe(2);
  });
});
