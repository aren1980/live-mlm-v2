import { IsIn } from 'class-validator';

import { TicketStatus } from '../../../common/enums';

/** 工单状态流转请求体（admin）：处理中/关闭。 */
export class UpdateTicketStatusDto {
  @IsIn([TicketStatus.PROCESSING, TicketStatus.CLOSED])
  status: TicketStatus;
}
