import { IsString, MaxLength, MinLength } from 'class-validator';

/** 重置管理员密码请求体。 */
export class ResetPasswordDto {
  @IsString()
  @MinLength(6)
  @MaxLength(72)
  password: string;
}
