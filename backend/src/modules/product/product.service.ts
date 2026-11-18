import { HttpStatus, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { FindOptionsWhere, Repository } from 'typeorm';

import { Product } from '../../entities/product.entity';
import { ProductStatus } from '../../common/enums';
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

/** 商品服务：产品/课程统一的 CRUD 与分页筛选。 */
@Injectable()
export class ProductService {
  constructor(@InjectRepository(Product) private readonly productRepo: Repository<Product>) {}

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
}
