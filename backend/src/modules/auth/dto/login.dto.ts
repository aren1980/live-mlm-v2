import { IsNotEmpty, IsString, Length, MaxLength, MinLength } from 'class-validator';

/** 登录请求体。identifier 支持用户名或手机号。 */
export class LoginDto {
  @IsString()
  @IsNotEmpty()
  @Length(1, 128)
  identifier: string;

  @IsString()
  @MinLength(6)
  @MaxLength(72)
  password: string;
}
