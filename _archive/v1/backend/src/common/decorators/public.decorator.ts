import { SetMetadata } from '@nestjs/common';

/** @Public() 装饰器对应的元数据键，由 JwtAuthGuard 读取。 */
export const IS_PUBLIC_KEY = 'isPublic';

/**
 * 标记接口为公开访问（跳过全局 JWT 守卫）。
 * 用于登录、注册、健康检查等白名单路由。
 */
export const Public = (): MethodDecorator & ClassDecorator => SetMetadata(IS_PUBLIC_KEY, true);
