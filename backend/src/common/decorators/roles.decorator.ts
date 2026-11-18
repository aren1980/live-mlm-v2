import { SetMetadata } from '@nestjs/common';
import { UserRole } from '../enums';

/** @Roles() 装饰器对应的元数据键，由 RolesGuard 读取。 */
export const ROLES_KEY = 'roles';

/**
 * 标记接口所需角色（如 @Roles(UserRole.ADMIN)）。
 * 与全局 RolesGuard 配合：未标注则不限制角色。
 */
export const Roles = (...roles: UserRole[]): MethodDecorator & ClassDecorator =>
  SetMetadata(ROLES_KEY, roles);
