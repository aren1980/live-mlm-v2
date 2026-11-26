import { IsIn, IsInt, IsOptional, IsString, Max, Min } from 'class-validator';
import { Type } from 'class-transformer';

import { Level, UserRole, UserStatus } from '../../../common/enums';

/** 会员管理列表分页/筛选参数（admin）。 */
export class AdminUserQueryDto {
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

  /** 用户名/手机号模糊搜索。 */
  @IsOptional()
  @IsString()
  keyword?: string;

  @IsOptional()
  @IsIn(Object.values(UserRole))
  role?: UserRole;

  @IsOptional()
  @IsIn(Object.values(Level))
  level?: Level;

  @IsOptional()
  @IsIn(Object.values(UserStatus))
  status?: UserStatus;
}
