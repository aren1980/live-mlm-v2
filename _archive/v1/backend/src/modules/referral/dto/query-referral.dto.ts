import { IsInt, IsOptional, Max, Min } from 'class-validator';
import { Type } from 'class-transformer';

/** 团队树查询参数。maxDepth 仅影响展示层级，不改变「佣金最多两级」的合规约束。 */
export class TeamTreeQueryDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(10)
  maxDepth?: number;
}
