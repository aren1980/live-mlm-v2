/**
 * JWT 载荷结构。登录签发（T03）与 JwtStrategy 校验共用。
 * sub 为用户 ID，username/role 便于守卫直接读取，避免额外查库。
 */
export interface JwtPayload {
  /** 用户 ID */
  sub: number;
  /** 登录名 */
  username: string;
  /** 角色：member / distributor / admin */
  role: string;
  /** 签发时间（秒，由 jwt 自动注入） */
  iat?: number;
  /** 过期时间（秒，由 jwt 自动注入） */
  exp?: number;
}
