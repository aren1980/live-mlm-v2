import {
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Length,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { Type } from 'class-transformer';
import { ProductCategory, ProductStatus } from '../../../common/enums';

/** 金额格式：非负、最多两位小数（decimal.js 字符串传输，禁止 float）。 */
const MONEY_PATTERN = /^\d{1,10}(\.\d{1,2})?$/;

/** 创建商品请求体。 */
export class CreateProductDto {
  @IsString()
  @Length(1, 128)
  name: string;

  @IsIn(Object.values(ProductCategory))
  category: ProductCategory;

  @IsString()
  @Matches(MONEY_PATTERN, { message: '价格需为最多两位小数的非负金额' })
  price: string;

  @IsString()
  @Matches(MONEY_PATTERN, { message: '成本价需为最多两位小数的非负金额' })
  costPrice: string;

  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(2147483647)
  pv: number;

  @IsOptional()
  @IsIn(Object.values(ProductStatus))
  status?: ProductStatus;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  coverImage?: string;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  images?: string[];

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(2147483647)
  sort?: number;

  @IsOptional()
  @IsBoolean()
  isCommissionEnabled?: boolean;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(2147483647)
  purchaseLimit?: number;
}
