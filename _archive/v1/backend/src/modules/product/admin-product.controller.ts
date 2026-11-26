import { Body, Controller, Get, Post } from '@nestjs/common';

import { Roles } from '../../common/decorators/roles.decorator';
import { UserRole } from '../../common/enums';
import { ProductService } from './product.service';
import { BatchProductStatusDto } from './dto/batch-product-status.dto';

/** 商品管理路由（全局前缀 /api 下），仅 admin 可访问。 */
@Controller('admin/products')
@Roles(UserRole.ADMIN)
export class AdminProductController {
  constructor(private readonly productService: ProductService) {}

  @Get('stats')
  stats() {
    return this.productService.getSalesStats();
  }

  @Post('batch-status')
  batchStatus(@Body() dto: BatchProductStatusDto) {
    return this.productService.batchStatus(dto.ids, dto.status);
  }
}
