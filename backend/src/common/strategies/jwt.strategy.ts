import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { InjectRepository } from '@nestjs/typeorm';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { Repository } from 'typeorm';
import { JwtPayload } from '../types/jwt-payload.interface';
import { User } from '../../entities/user.entity';
import { UserStatus } from '../enums';

/**
 * JWT 校验策略：
 * 从 Authorization: Bearer <token> 提取并校验令牌，
 * 校验通过后按 payload.sub 回查用户，确认用户存在且状态正常，
 * 最终将载荷挂载到 request.user（供 @CurrentUser() 与 RolesGuard 使用）。
 */
@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy, 'jwt') {
  constructor(
    configService: ConfigService,
    @InjectRepository(User) private readonly userRepo: Repository<User>,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: configService.get<string>('jwt.secret', 'change-me-in-production'),
    });
  }

  async validate(payload: JwtPayload): Promise<JwtPayload> {
    if (!payload || payload.sub == null) {
      throw new UnauthorizedException('无效的访问令牌');
    }

    // JWT 标准（RFC 7519）将 sub 定义为字符串，jsonwebtoken 签发后 sub 会被反序列化为 string。
    // 这里统一转成 number 再查库，兼容 string / number 两种情况。
    const userId = Number(payload.sub);
    if (!Number.isInteger(userId) || userId <= 0) {
      throw new UnauthorizedException('无效的访问令牌');
    }

    const user = await this.userRepo.findOne({ where: { id: userId } });
    if (!user) {
      throw new UnauthorizedException('用户不存在或已注销');
    }
    if (user.status !== UserStatus.ACTIVE) {
      throw new UnauthorizedException('账号已被冻结或拉黑');
    }

    // 把 sub 归一化为 number，确保下游 @CurrentUser('sub') / user.sub 拿到的是数字。
    return { ...payload, sub: userId };
  }
}
