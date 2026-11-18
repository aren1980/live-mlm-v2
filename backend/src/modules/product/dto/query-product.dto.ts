import { IsIn, IsInt, IsOptional, Max, Min } from 'class-validator';
import { Type } from 'class-transformer';
import { ProductCategory, ProductStatus } from '../../../common/enums';

/** 商品列表分页/筛选参数。 */
export class QueryProductDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number = 1;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  pageSize?: number = 20;

  @IsOptional()
  @IsIn(Object.values(ProductCategory))
  category?: ProductCategory;

  @IsOptional()
  @IsIn(Object.values(ProductStatus))
  status?: ProductStatus;
}
