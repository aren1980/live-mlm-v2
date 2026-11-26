import { IsIn, IsInt, IsOptional, Max, Min } from 'class-validator';
import { Type } from 'class-transformer';

import { TicketPriority, TicketStatus } from '../../../common/enums';

/** 工单列表查询参数（会员/admin 共用，userId 仅供 admin 使用）。 */
export class QueryTicketDto {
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
  @IsIn(Object.values(TicketStatus))
  status?: TicketStatus;

  @IsOptional()
  @IsIn(Object.values(TicketPriority))
  priority?: TicketPriority;

  /** 按提交用户筛选（仅 admin 有效）。 */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  userId?: number;
}
