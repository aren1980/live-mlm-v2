import { HttpStatus, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Decimal } from 'decimal.js';
import { FindOptionsWhere, In, Repository } from 'typeorm';

import { Product } from '../../entities/product.entity';
import { Order } from '../../entities/order.entity';
import { OrderStatus, ProductStatus } from '../../common/enums';
import { BizException } from '../../common/exceptions/business.exception';
import { ErrorCode } from '../../common/constants/error-code.constant';
import { CreateProductDto } from './dto/create-product.dto';
import { UpdateProductDto } from './dto/update-product.dto';
import { QueryProductDto } from './dto/query-product.dto';

/** 商品分页结果。 */
export interface PaginatedProducts {
  items: Product[];
  total: number;
  page: number;
  pageSize: number;
}

/** 单个商品销售统计。 */
export interface ProductSalesStat {
  productId: number;
  name: string;
  category: string;
  status: ProductStatus;
  price: string;
  pv: number;
  /** 销量（件）。 */
  salesCount: number;
  /** 销售额。 */
  salesAmount: string;
  /** PV 总量。 */
  totalPv: number;
}

/** 商品销售统计聚合结果。 */
export interface ProductSalesStats {
  items: ProductSalesStat[];
  summary: {
    productCount: number;
    totalSalesCount: number;
    totalSalesAmount: string;
    totalPv: number;
  };
}

/** 计入销售额的订单状态。 */
const SALES_ORDER_STATUSES = [OrderStatus.PAID, OrderStatus.SHIPPED, OrderStatus.COMPLETED];

/** 商品服务：产品/课程统一的 CRUD 与分页筛选，以及 admin 销售统计/批量上下架。 */
@Injectable()
export class ProductService {
  constructor(
    @InjectRepository(Product) private readonly productRepo: Repository<Product>,
    @InjectRepository(Order) private readonly orderRepo: Repository<Order>,
  ) {}

  async create(dto: CreateProductDto): Promise<Product> {
    const product = this.productRepo.create({
      name: dto.name,
      category: dto.category,
      price: dto.price,
      costPrice: dto.costPrice,
      pv: dto.pv,
      status: dto.status ?? ProductStatus.ON_SALE,
      coverImage: dto.coverImage ?? null,
      images: dto.images ?? [],
      description: dto.description ?? null,
      sort: dto.sort ?? 0,
      isCommissionEnabled: dto.isCommissionEnabled ?? true,
      purchaseLimit: dto.purchaseLimit ?? 0,
    });
    return this.productRepo.save(product);
  }

  async update(id: number, dto: UpdateProductDto): Promise<Product> {
    const product = await this.findOne(id);
    Object.assign(product, dto);
    return this.productRepo.save(product);
  }

  async remove(id: number): Promise<void> {
    const product = await this.findOne(id);
    await this.productRepo.remove(product);
  }

  async findOne(id: number): Promise<Product> {
    const product = await this.productRepo.findOne({ where: { id } });
    if (!product) {
      throw new BizException('商品不存在', ErrorCode.PRODUCT_NOT_FOUND, HttpStatus.NOT_FOUND);
    }
    return product;
  }

  async list(query: QueryProductDto): Promise<PaginatedProducts> {
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 20;

    const where: FindOptionsWhere<Product> = {};
    if (query.category) {
      where.category = query.category;
    }
    if (query.status) {
      where.status = query.status;
    }

    const [items, total] = await this.productRepo.findAndCount({
      where,
      order: { sort: 'DESC', id: 'DESC' },
      skip: (page - 1) * pageSize,
      take: pageSize,
    });

    return { items, total, page, pageSize };
  }

  /** 每个商品的销售统计（销量、销售额、PV 总量），按商品聚合，供 admin 套餐管理页使用。 */
  async getSalesStats(): Promise<ProductSalesStats> {
    const [products, rows] = await Promise.all([
      this.productRepo.find({ order: { sort: 'DESC', id: 'ASC' } }),
      this.orderRepo
        .createQueryBuilder('o')
        .select('o.product_id', 'productId')
        .addSelect('COALESCE(SUM(o.quantity), 0)', 'salesCount')
        .addSelect('COALESCE(SUM(o.total_amount), 0)', 'salesAmount')
        .addSelect('COALESCE(SUM(o.total_pv), 0)', 'totalPv')
        .where('o.status IN (:...statuses)', { statuses: SALES_ORDER_STATUSES })
        .groupBy('o.product_id')
        .getRawMany<{
          productId: number | string;
          salesCount: number | string;
          salesAmount: string;
          totalPv: number | string;
        }>(),
    ]);

    const statMap = new Map(rows.map((row) => [Number(row.productId), row]));
    const items: ProductSalesStat[] = products.map((product) => {
      const row = statMap.get(product.id);
      return {
        productId: product.id,
        name: product.name,
        category: product.category,
        status: product.status,
        price: product.price,
        pv: product.pv,
        salesCount: Number(row?.salesCount ?? 0),
        salesAmount: this.normalizeMoney(row?.salesAmount),
        totalPv: Number(row?.totalPv ?? 0),
      };
    });

    const summary = items.reduce(
      (acc, item) => {
        acc.totalSalesCount += item.salesCount;
        acc.totalSalesAmount = new Decimal(acc.totalSalesAmount).plus(item.salesAmount).toFixed(2);
        acc.totalPv += item.totalPv;
        return acc;
      },
      { productCount: items.length, totalSalesCount: 0, totalSalesAmount: '0.00', totalPv: 0 },
    );

    return { items, summary };
  }

  /** 批量上下架。 */
  async batchStatus(ids: number[], status: ProductStatus): Promise<{ updated: number }> {
    const result = await this.productRepo.update({ id: In(ids) }, { status });
    return { updated: result.affected ?? 0 };
  }

  private normalizeMoney(value: string | null | undefined): string {
    if (value === null || value === undefined || value === '') {
      return '0.00';
    }
    return new Decimal(value).toFixed(2);
  }
}
