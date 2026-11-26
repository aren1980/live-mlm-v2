import { IsBoolean, IsInt, IsOptional, IsString, Matches, MaxLength, Min } from 'class-validator';
import { Type } from 'class-transformer';

/**
 * 职级佣金配置更新请求体（admin）。
 * 比例字段为 numeric(5,4) 字符串，如 0.1000 表示 10%。
 */
export class UpdateCommissionConfigDto {
  @IsOptional()
  @IsString()
  @MaxLength(32)
  name?: string;

  @IsOptional()
  @Matches(/^0(\.\d{1,4})?$/, { message: '比例需为 0~1 之间、最多 4 位小数的字符串' })
  directRate?: string;

  @IsOptional()
  @Matches(/^0(\.\d{1,4})?$/, { message: '比例需为 0~1 之间、最多 4 位小数的字符串' })
  indirectRate?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  pvRequirement?: number;

  @IsOptional()
  @IsBoolean()
  enabled?: boolean;
}
