import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { Product } from '../../entities/product.entity';
import { Order } from '../../entities/order.entity';
import { ProductService } from './product.service';
import { ProductController } from './product.controller';
import { AdminProductController } from './admin-product.controller';

/** 商品管理模块。 */
@Module({
  imports: [TypeOrmModule.forFeature([Product, Order])],
  controllers: [ProductController, AdminProductController],
  providers: [ProductService],
  exports: [ProductService],
})
export class ProductModule {}
