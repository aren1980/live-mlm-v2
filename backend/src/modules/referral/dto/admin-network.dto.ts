import { IsIn, IsInt, IsOptional, Max, Min } from 'class-validator';
import { Type } from 'class-transformer';
import { Level } from '../../../common/enums';

/** 网络树查询参数。maxDepth 仅影响展示层级。 */
export class AdminNetworkTreeQueryDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  root?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(10)
  maxDepth?: number;
}

/** 某会员下级列表查询参数。 */
export class AdminNetworkMembersQueryDto {
  @Type(() => Number)
  @IsInt()
  @Min(1)
  userId: number;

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
  keyword?: string;

  @IsOptional()
  @IsIn(Object.values(Level))
  level?: Level;
}

/** 会员搜索参数。 */
export class AdminNetworkSearchQueryDto {
  keyword?: string;
}
