import { IsString, MinLength } from 'class-validator';

/** 工单回复请求体。 */
export class CreateReplyDto {
  @IsString()
  @MinLength(1)
  content: string;
}
