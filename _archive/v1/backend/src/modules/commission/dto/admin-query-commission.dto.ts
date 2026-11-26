import { IsIn, IsInt, IsOptional, Max, Min } from 'class-validator';
import { Type } from 'class-transformer';

import { CommissionStatus, CommissionType } from '../../../common/enums';

/** 佣金发放管理（admin）分页/筛选参数。 */
export class AdminQueryCommissionDto {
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
  @IsIn(Object.values(CommissionStatus))
  status?: CommissionStatus;

  @IsOptional()
  @IsIn(Object.values(CommissionType))
  type?: CommissionType;

  /** 按受益人用户 ID 筛选。 */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  beneficiaryId?: number;
}
