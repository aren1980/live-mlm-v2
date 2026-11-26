import { registerAs } from '@nestjs/config';

export interface JwtConfig {
  secret: string;
  expiresIn: string;
}

/** JWT 签发与校验配置。生产环境务必通过环境变量注入强密钥。 */
export default registerAs('jwt', (): JwtConfig => ({
  secret: process.env.JWT_SECRET ?? 'change-me-in-production',
  expiresIn: process.env.JWT_EXPIRES_IN ?? '7d',
}));
