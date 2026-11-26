import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ROLES_KEY } from '../decorators/roles.decorator';
import { UserRole } from '../enums';
import { JwtPayload } from '../types/jwt-payload.interface';

/**
 * 角色守卫：读取 @Roles() 元数据并校验 request.user.role。
 * 必须在 JWT 守卫之后执行（注册为第二个 APP_GUARD），因此 request.user 已由 JwtStrategy 填充。
 */
@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const required = this.reflector.getAllAndOverride<UserRole[]>(ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!required || required.length === 0) {
      return true;
    }

    const request = context.switchToHttp().getRequest<{ user?: JwtPayload }>();
    const user = request.user;
    if (!user) {
      throw new UnauthorizedException('未登录');
    }
    if (!required.includes(user.role as UserRole)) {
      throw new ForbiddenException('无权限执行该操作');
    }
    return true;
  }
}
