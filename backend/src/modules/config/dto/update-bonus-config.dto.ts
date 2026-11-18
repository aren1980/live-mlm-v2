import { IsBoolean, IsObject, IsOptional } from 'class-validator';

/** 奖金/参数配置更新请求体（admin）。params 为 jsonb 规则参数。 */
export class UpdateBonusConfigDto {
  @IsOptional()
  @IsBoolean()
  enabled?: boolean;

  @IsOptional()
  @IsObject()
  params?: Record<string, unknown>;
}
