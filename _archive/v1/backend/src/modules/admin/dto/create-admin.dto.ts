import { IsOptional, IsString, Length, Matches, MaxLength, MinLength } from 'class-validator';

/** 创建管理员账号请求体（复用 users 表 role=admin）。 */
export class CreateAdminDto {
  @IsString()
  @Length(3, 64)
  username: string;

  @IsString()
  @MinLength(6)
  @MaxLength(72)
  password: string;

  /** 手机号（可选，唯一）。 */
  @IsOptional()
  @IsString()
  @Matches(/^1\d{10}$/, { message: '手机号格式不正确' })
  @MaxLength(20)
  phone?: string;
}
