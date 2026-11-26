import { IsInt, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';
import { Type } from 'class-transformer';

/** 操作日志列表查询参数（admin）。 */
export class QueryAuditLogDto {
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

  /** 按操作管理员筛选。 */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  adminId?: number;

  /** 按动作筛选。 */
  @IsOptional()
  @IsString()
  @MaxLength(64)
  action?: string;

  /** 按模块筛选。 */
  @IsOptional()
  @IsString()
  @MaxLength(64)
  module?: string;
}
