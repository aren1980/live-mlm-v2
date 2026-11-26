import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { FindOptionsWhere, Repository } from 'typeorm';
import { Decimal } from 'decimal.js';

import { Order } from '../../entities/order.entity';
import { Product } from '../../entities/product.entity';
import { OrderStatus, ProductStatus, UserRole } from '../../common/enums';
import { BizException } from '../../common/exceptions/business.exception';
import { ErrorCode } from '../../common/constants/error-code.constant';
import { generateOrderNo } from '../../common/utils/random.util';
import { CreateOrderDto } from './dto/create-order.dto';
import { QueryOrderDto } from './dto/query-order.dto';
import { SettlementTrigger, SETTLEMENT_TRIGGER } from './settlement-trigger';

/**
 * 订单状态机合法流转表（集中定义，禁止散落字符串字面量）。
 * pending → paid → shipped → completed；pending/paid/shipped 可 cancelled/refunded。
 */
const ORDER_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  [OrderStatus.PENDING]: [OrderStatus.PAID, OrderStatus.CANCELLED],
  [OrderStatus.PAID]: [OrderStatus.SHIPPED, OrderStatus.COMPLETED, OrderStatus.REFUNDED],
  [OrderStatus.SHIPPED]: [OrderStatus.COMPLETED, OrderStatus.REFUNDED],
  [OrderStatus.COMPLETED]: [],
  [OrderStatus.CANCELLED]: [],
  [OrderStatus.REFUNDED]: [],
};

/** 订单分页结果。 */
export interface PaginatedOrders {
  items: Order[];
  total: number;
  page: number;
  pageSize: number;
}

/** 订单服务：下单（价格/PV 快照）、支付、确认完成（触发结算入口）、状态机流转。 */
@Injectable()
export class OrderService {
  constructor(
    @InjectRepository(Order) private readonly orderRepo: Repository<Order>,
    @InjectRepository(Product) private readonly productRepo: Repository<Product>,
    @Inject(SETTLEMENT_TRIGGER) private readonly settlementTrigger: SettlementTrigger,
  ) {}

  /** 下单：校验商品并快照单价/总额/PV，生成业务单号，状态 pending。 */
  async create(userId: number, dto: CreateOrderDto): Promise<Order> {
    const product = await this.productRepo.findOne({ where: { id: dto.productId } });
    if (!product) {
      throw new BizException('商品不存在', ErrorCode.PRODUCT_NOT_FOUND, HttpStatus.NOT_FOUND);
    }
    if (product.status !== ProductStatus.ON_SALE) {
      throw new BizException('商品已下架', ErrorCode.PRODUCT_OFF_SALE);
    }

    // 金额统一 decimal.js 计算，禁止原生 float。
    const unitPrice = new Decimal(product.price).toFixed(2);
    const totalAmount = new Decimal(unitPrice).mul(dto.quantity).toFixed(2);
    const totalPv = product.pv * dto.quantity;

    const order = this.orderRepo.create({
      orderNo: generateOrderNo(),
      userId,
      productId: product.id,
      quantity: dto.quantity,
      unitPrice,
      totalAmount,
      totalPv,
      status: OrderStatus.PENDING,
    });
    return this.orderRepo.save(order);
  }

  /** 支付（模拟回调/直接标记）：pending → paid，记录 paid_at。 */
  async pay(orderId: number, actorId: number): Promise<Order> {
    const order = await this.getOwnedOrder(orderId, actorId);
    this.assertTransition(order.status, OrderStatus.PAID);
    order.status = OrderStatus.PAID;
    order.paidAt = new Date();
    return this.orderRepo.save(order);
  }

  /** 确认完成：paid → completed，记录 completed_at，并触发结算入口（T04 接入）。 */
  async complete(orderId: number, actorId: number): Promise<Order> {
    const order = await this.getOwnedOrder(orderId, actorId);
    this.assertTransition(order.status, OrderStatus.COMPLETED);
    order.status = OrderStatus.COMPLETED;
    order.completedAt = new Date();
    const saved = await this.orderRepo.save(order);

    // 结算入口：T04 由 SettlementModule 实现 BullMQ 任务，幂等由 settlement_tasks 唯一约束兜底。
    await this.settlementTrigger.trigger(saved.id);
    return saved;
  }

  /** 取消订单：pending → cancelled。 */
  async cancel(orderId: number, actorId: number): Promise<Order> {
    const order = await this.getOwnedOrder(orderId, actorId);
    this.assertTransition(order.status, OrderStatus.CANCELLED);
    order.status = OrderStatus.CANCELLED;
    return this.orderRepo.save(order);
  }

  /** 查询订单详情（会员仅可查本人，admin 可查任意）。 */
  async findOne(orderId: number, actorId: number, actorRole: string): Promise<Order> {
    const order = await this.orderRepo.findOne({ where: { id: orderId } });
    if (!order) {
      throw new BizException('订单不存在', ErrorCode.ORDER_NOT_FOUND, HttpStatus.NOT_FOUND);
    }
    if (actorRole !== UserRole.ADMIN && Number(order.userId) !== Number(actorId)) {
      throw new BizException('无权查看该订单', ErrorCode.FORBIDDEN, HttpStatus.FORBIDDEN);
    }
    return order;
  }

  /** 订单列表（会员仅返回本人订单，admin 返回全部，支持状态筛选与分页）。 */
  async list(actorId: number, actorRole: string, query: QueryOrderDto): Promise<PaginatedOrders> {
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 20;

    const where: FindOptionsWhere<Order> = {};
    if (actorRole !== UserRole.ADMIN) {
      where.userId = actorId;
    }
    if (query.status) {
      where.status = query.status;
    }

    const [items, total] = await this.orderRepo.findAndCount({
      where,
      order: { id: 'DESC' },
      skip: (page - 1) * pageSize,
      take: pageSize,
    });

    return { items, total, page, pageSize };
  }

  private async getOwnedOrder(orderId: number, actorId: number): Promise<Order> {
    const order = await this.orderRepo.findOne({ where: { id: orderId } });
    if (!order) {
      throw new BizException('订单不存在', ErrorCode.ORDER_NOT_FOUND, HttpStatus.NOT_FOUND);
    }
    if (Number(order.userId) !== Number(actorId)) {
      throw new BizException('无权操作该订单', ErrorCode.FORBIDDEN, HttpStatus.FORBIDDEN);
    }
    return order;
  }

  private assertTransition(current: OrderStatus, next: OrderStatus): void {
    const allowed = ORDER_TRANSITIONS[current];
    if (!allowed || !allowed.includes(next)) {
      throw new BizException(
        `订单状态不允许从 ${current} 变更为 ${next}`,
        ErrorCode.ORDER_STATUS_FORBIDDEN,
      );
    }
  }
}
