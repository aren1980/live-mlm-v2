import { IsIn, IsOptional, IsString, MaxLength } from 'class-validator';

import { Level, UserStatus } from '../../../common/enums';

/** 会员编辑请求体（admin）：封禁/解封、手动调整职级、备注，字段全可选。 */
export class AdminUpdateUserDto {
  @IsOptional()
  @IsIn(Object.values(UserStatus))
  status?: UserStatus;

  @IsOptional()
  @IsIn(Object.values(Level))
  level?: Level;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  remark?: string;
}
