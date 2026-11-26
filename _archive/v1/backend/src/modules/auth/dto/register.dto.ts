import {
  IsEmail,
  IsOptional,
  IsString,
  Length,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';

/** 注册请求体。username 为必填登录名，phone/email 可选但需满足唯一性。 */
export class RegisterDto {
  @IsString()
  @Length(3, 64)
  username: string;

  @IsOptional()
  @IsString()
  @Matches(/^1\d{10}$/, { message: '手机号格式不正确' })
  phone?: string;

  @IsOptional()
  @IsEmail({}, { message: '邮箱格式不正确' })
  email?: string;

  @IsString()
  @MinLength(6)
  @MaxLength(72)
  password: string;

  /** 推荐人邀请码（可选，用于绑定直接推荐人）。 */
  @IsOptional()
  @IsString()
  @Length(4, 16)
  referrerCode?: string;
}
