import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

import { moneyTransformer } from '../common/database/decimal.transformer';
import { ProductCategory, ProductStatus } from '../common/enums';

/** 商品表：产品/课程统一，按「代发 + 差价结算」，零售利润 = 零售价 − 成本价。 */
@Entity('products')
export class Product {
  @PrimaryGeneratedColumn({ type: 'bigint' })
  id: number;

  /** 商品名。 */
  @Column({ type: 'varchar', length: 128 })
  name: string;

  /** 品类：product / course。 */
  @Column({ type: 'varchar', length: 16, default: ProductCategory.PRODUCT })
  category: ProductCategory;

  /** 零售价（实际支付金额）。 */
  @Column({
    type: 'numeric',
    precision: 12,
    scale: 2,
    transformer: moneyTransformer,
  })
  price: string;

  /** 批发/成本价（零售利润基数）。 */
  @Column({
    name: 'cost_price',
    type: 'numeric',
    precision: 12,
    scale: 2,
    transformer: moneyTransformer,
  })
  costPrice: string;

  /** 业绩积分（整数，仅考核，不可提现）。 */
  @Column({ type: 'int', default: 0 })
  pv: number;

  /** 封面图 URL（可空）。 */
  @Column({ name: 'cover_image', type: 'varchar', length: 500, nullable: true })
  coverImage: string | null;

  /** 多图 URL 数组（jsonb，默认空数组）。 */
  @Column({ type: 'jsonb', nullable: true, default: () => "'[]'" })
  images: string[];

  /** 商品描述（支持富文本/纯文本，可空）。 */
  @Column({ type: 'text', nullable: true })
  description: string | null;

  /** 排序权重（越大越靠前）。 */
  @Column({ type: 'int', default: 0 })
  sort: number;

  /** 是否参与佣金结算。 */
  @Column({ name: 'is_commission_enabled', type: 'boolean', default: true })
  isCommissionEnabled: boolean;

  /** 限购数量（0 = 不限购）。 */
  @Column({ name: 'purchase_limit', type: 'int', default: 0 })
  purchaseLimit: number;

  /** 上架状态：on_sale / off_sale。 */
  @Column({ type: 'varchar', length: 16, default: ProductStatus.ON_SALE })
  status: ProductStatus;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
}
