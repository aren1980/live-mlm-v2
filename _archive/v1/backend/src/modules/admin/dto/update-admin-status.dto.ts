import { IsIn } from 'class-validator';

import { UserStatus } from '../../../common/enums';

/** 启用/禁用管理员请求体。 */
export class UpdateAdminStatusDto {
  @IsIn([UserStatus.ACTIVE, UserStatus.FROZEN])
  status: UserStatus;
}
