import { IsInt, Max, Min } from 'class-validator';
import { Type } from 'class-transformer';

/** 下单请求体（一期单品单订单）。 */
export class CreateOrderDto {
  @Type(() => Number)
  @IsInt()
  @Min(1)
  productId: number;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(999)
  quantity: number;
}
