import { ArrayNotEmpty, ArrayUnique, IsArray, IsIn, IsInt } from 'class-validator';
import { ProductStatus } from '../../../common/enums';

/** 商品批量上下架请求体。 */
export class BatchProductStatusDto {
  @IsArray()
  @ArrayNotEmpty()
  @ArrayUnique()
  @IsInt({ each: true })
  ids: number[];

  @IsIn(Object.values(ProductStatus))
  status: ProductStatus;
}
