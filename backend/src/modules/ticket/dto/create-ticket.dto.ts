import { IsIn, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';

import { TicketPriority } from '../../../common/enums';

/** 会员提交工单请求体。 */
export class CreateTicketDto {
  @IsString()
  @MinLength(1)
  @MaxLength(255)
  subject: string;

  @IsString()
  @MinLength(1)
  content: string;

  @IsOptional()
  @IsIn(Object.values(TicketPriority))
  priority?: TicketPriority;
}
