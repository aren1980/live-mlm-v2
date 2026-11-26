import { OrderService } from './order.service';
import { Order } from '../../entities/order.entity';
import { Product } from '../../entities/product.entity';
import { OrderStatus, ProductStatus } from '../../common/enums';
import { BizException } from '../../common/exceptions/business.exception';

describe('OrderService', () => {
  let service: OrderService;
  let orderRepo: { create: jest.Mock; save: jest.Mock; findOne: jest.Mock; findAndCount: jest.Mock };
  let productRepo: { findOne: jest.Mock };
  let settlementTrigger: { trigger: jest.Mock };

  beforeEach(() => {
    orderRepo = {
      create: jest.fn((value: unknown) => value),
      save: jest.fn(async (value: unknown) => value),
      findOne: jest.fn(),
      findAndCount: jest.fn(),
    };
    productRepo = { findOne: jest.fn() };
    settlementTrigger = { trigger: jest.fn().mockResolvedValue(undefined) };
    service = new OrderService(orderRepo as never, productRepo as never, settlementTrigger as never);
  });

  it('下单：快照单价/总额/PV，初始状态为 pending', async () => {
    productRepo.findOne.mockResolvedValue({
      id: 1,
      price: '100.00',
      pv: 10,
      status: ProductStatus.ON_SALE,
    } as Product);
    orderRepo.save.mockImplementation(async (order: Order) => ({ ...order, id: 99 }) as Order);

    const order = await service.create(7, { productId: 1, quantity: 2 });

    expect(order.status).toBe(OrderStatus.PENDING);
    expect(order.unitPrice).toBe('100.00');
    expect(order.totalAmount).toBe('200.00');
    expect(order.totalPv).toBe(20);
    expect(order.orderNo).toBeDefined();
  });

  it('下单：商品不存在抛出业务异常', async () => {
    productRepo.findOne.mockResolvedValue(null);

    await expect(service.create(7, { productId: 999, quantity: 1 })).rejects.toBeInstanceOf(BizException);
  });

  it('状态机：pending 不能直接变更为 completed', async () => {
    orderRepo.findOne.mockResolvedValue({ id: 1, userId: 7, status: OrderStatus.PENDING } as Order);

    await expect(service.complete(1, 7)).rejects.toBeInstanceOf(BizException);
  });

  it('状态机：pending → paid → completed 正常流转并触发结算', async () => {
    const order = { id: 1, userId: 7, status: OrderStatus.PENDING } as Order;
    orderRepo.findOne.mockResolvedValue(order);
    orderRepo.save.mockImplementation(async (value: Order) => {
      Object.assign(order, value);
      return order;
    });

    const paid = await service.pay(1, 7);
    expect(paid.status).toBe(OrderStatus.PAID);
    expect(paid.paidAt).toBeInstanceOf(Date);

    const completed = await service.complete(1, 7);
    expect(completed.status).toBe(OrderStatus.COMPLETED);
    expect(completed.completedAt).toBeInstanceOf(Date);
    expect(settlementTrigger.trigger).toHaveBeenCalledWith(1);
  });
});
