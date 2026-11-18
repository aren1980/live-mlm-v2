import {
  Column,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  Unique,
} from 'typeorm';

import { moneyTransformer } from '../common/database/decimal.transformer';
import { OrderStatus } from '../common/enums';
import { Product } from './product.entity';
import { User } from './user.entity';

/** 订单表：一期按「单品单订单」设计。 */
@Entity('orders')
@Unique('uq_orders_order_no', ['orderNo'])
@Index('idx_orders_user_id', ['userId'])
@Index('idx_orders_status', ['status'])
export class Order {
  @PrimaryGeneratedColumn({ type: 'bigint' })
  id: number;

  /** 业务单号（唯一）。 */
  @Column({ name: 'order_no', type: 'varchar', length: 32 })
  orderNo: string;

  /** 下单人（买家=经销商本人）。 */
  @Column({ name: 'user_id', type: 'bigint' })
  userId: number;

  /** 商品。 */
  @Column({ name: 'product_id', type: 'bigint' })
  productId: number;

  /** 数量。 */
  @Column({ type: 'int', default: 1 })
  quantity: number;

  /** 下单时单价快照。 */
  @Column({
    name: 'unit_price',
    type: 'numeric',
    precision: 12,
    scale: 2,
    transformer: moneyTransformer,
  })
  unitPrice: string;

  /** 实际销售额 = unit_price × quantity。 */
  @Column({
    name: 'total_amount',
    type: 'numeric',
    precision: 12,
    scale: 2,
    transformer: moneyTransformer,
  })
  totalAmount: string;

  /** PV = product.pv × quantity。 */
  @Column({ name: 'total_pv', type: 'int', default: 0 })
  totalPv: number;

  /** 状态机：pending → paid → shipped → completed（可 cancelled/refunded）。 */
  @Column({ type: 'varchar', length: 16, default: OrderStatus.PENDING })
  status: OrderStatus;

  @Column({ name: 'paid_at', type: 'timestamptz', nullable: true })
  paidAt: Date | null;

  @Column({ name: 'completed_at', type: 'timestamptz', nullable: true })
  completedAt: Date | null;

  @ManyToOne(() => User, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'user_id' })
  user: User;

  @ManyToOne(() => Product, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'product_id' })
  product: Product;
}
