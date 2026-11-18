import { IsIn, IsInt, IsNotEmpty, IsOptional, IsString, MaxLength, Min } from 'class-validator';
import { Type } from 'class-transformer';
import { MessageType } from '../../../common/enums';

/** 创建消息/公告请求体。 */
export class CreateMessageDto {
  @IsIn(Object.values(MessageType))
  type: MessageType;

  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  title: string;

  @IsString()
  @IsNotEmpty()
  content: string;

  /** 通知类消息的接收用户（公告忽略此字段）。 */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  userId?: number;
}
