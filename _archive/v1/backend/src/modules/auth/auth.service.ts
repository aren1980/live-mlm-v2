import { HttpStatus, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { JwtService } from '@nestjs/jwt';
import { DataSource, Repository } from 'typeorm';
import * as bcrypt from 'bcrypt';

import { User } from '../../entities/user.entity';
import { Wallet } from '../../entities/wallet.entity';
import { Level, UserRole, UserStatus } from '../../common/enums';
import { JwtPayload } from '../../common/types/jwt-payload.interface';
import { BizException } from '../../common/exceptions/business.exception';
import { ErrorCode } from '../../common/constants/error-code.constant';
import { AuditAction, AuditModuleCode } from '../../common/constants/audit-action.constant';
import { AuditService } from '../audit/audit.service';
import { generateReferralCode } from '../../common/utils/random.util';
import { ReferralService } from '../referral/referral.service';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';

/** 对外暴露的安全用户信息（不含密码哈希）。 */
export interface SafeUser {
  id: number;
  username: string;
  phone: string | null;
  email: string | null;
  role: UserRole;
  referralCode: string;
  level: Level;
  /** 个人累计有效 PV（仅考核，不可提现）。 */
  pvTotal: number;
  status: UserStatus;
  referrerId: number | null;
  createdAt: Date;
}

/** 登录/注册返回结构。 */
export interface AuthResult {
  accessToken: string;
  user: SafeUser;
}

/**
 * 用户与认证服务：注册（邀请码绑定 + 闭包表 + 钱包）、登录（JWT 签发）、资料查询。
 */
@Injectable()
export class AuthService {
  constructor(
    @InjectRepository(User) private readonly userRepo: Repository<User>,
    @InjectRepository(Wallet) private readonly walletRepo: Repository<Wallet>,
    private readonly jwtService: JwtService,
    private readonly referralService: ReferralService,
    private readonly dataSource: DataSource,
    private readonly auditService: AuditService,
  ) {}

  /**
   * 注册：校验唯一性 → 解析推荐人 → 生成唯一邀请码 → 事务内创建用户 + 钱包 + 推荐闭包链。
   */
  async register(dto: RegisterDto): Promise<AuthResult> {
    const conflict = await this.userRepo.findOne({
      where: [
        { username: dto.username },
        ...(dto.phone ? [{ phone: dto.phone }] : []),
        ...(dto.email ? [{ email: dto.email }] : []),
      ],
    });
    if (conflict) {
      throw new BizException('用户名、手机号或邮箱已存在', ErrorCode.USER_EXISTS);
    }

    let referrer: User | null = null;
    if (dto.referrerCode) {
      referrer = await this.referralService.validateReferralCode(dto.referrerCode);
      if (!referrer) {
        throw new BizException('邀请码无效', ErrorCode.INVALID_REFERRER_CODE);
      }
    }

    const passwordHash = await bcrypt.hash(dto.password, 10);
    const referralCode = await this.generateUniqueReferralCode();

    const user = await this.dataSource.transaction(async (manager) => {
      const txUserRepo = manager.getRepository(User);
      const txWalletRepo = manager.getRepository(Wallet);

      const created = await txUserRepo.save(
        txUserRepo.create({
          username: dto.username,
          phone: dto.phone ?? null,
          email: dto.email ?? null,
          passwordHash,
          role: UserRole.MEMBER,
          referralCode,
          referrerId: referrer?.id ?? null,
          level: Level.V1,
          pvTotal: 0,
          status: UserStatus.ACTIVE,
        }),
      );

      await txWalletRepo.save(
        txWalletRepo.create({
          userId: created.id,
          balance: '0.00',
          frozenBalance: '0.00',
          totalEarned: '0.00',
          totalWithdrawn: '0.00',
        }),
      );

      await this.referralService.buildReferralChain(manager, created.id, referrer?.id ?? null);
      return created;
    });

    return { accessToken: await this.signToken(user), user: this.toSafeUser(user) };
  }

  /** 登录：用户名或手机号 + 密码，签发 JWT。 */
  async login(dto: LoginDto): Promise<AuthResult> {
    const user = await this.userRepo.findOne({
      where: [{ username: dto.identifier }, { phone: dto.identifier }],
    });
    if (!user) {
      throw new BizException('用户名或密码错误', ErrorCode.INVALID_CREDENTIALS, HttpStatus.UNAUTHORIZED);
    }

    const matched = await bcrypt.compare(dto.password, user.passwordHash);
    if (!matched) {
      throw new BizException('用户名或密码错误', ErrorCode.INVALID_CREDENTIALS, HttpStatus.UNAUTHORIZED);
    }

    if (user.status !== UserStatus.ACTIVE) {
      throw new BizException('账号已被冻结或拉黑', ErrorCode.USER_DISABLED, HttpStatus.FORBIDDEN);
    }

    if (user.role === UserRole.ADMIN) {
      await this.auditService.log({
        adminId: user.id,
        action: AuditAction.LOGIN,
        module: AuditModuleCode.AUTH,
        description: `管理员 ${user.username} 登录系统`,
      });
    }

    return { accessToken: await this.signToken(user), user: this.toSafeUser(user) };
  }

  /** 查询当前登录用户资料。 */
  async getProfile(userId: number): Promise<SafeUser> {
    const user = await this.userRepo.findOne({ where: { id: userId } });
    if (!user) {
      throw new BizException('用户不存在', ErrorCode.USER_NOT_FOUND, HttpStatus.NOT_FOUND);
    }
    return this.toSafeUser(user);
  }

  /** 生成唯一邀请码（冲突时重试，极端情况下失败返回业务错误）。 */
  private async generateUniqueReferralCode(): Promise<string> {
    for (let i = 0; i < 10; i += 1) {
      const code = generateReferralCode();
      const exists = await this.userRepo.findOne({ where: { referralCode: code } });
      if (!exists) {
        return code;
      }
    }
    throw new BizException('邀请码生成失败，请重试', ErrorCode.SERVER_ERROR, HttpStatus.INTERNAL_SERVER_ERROR);
  }

  private async signToken(user: User): Promise<string> {
    const payload: JwtPayload = { sub: user.id, username: user.username, role: user.role };
    return this.jwtService.signAsync(payload);
  }

  private toSafeUser(user: User): SafeUser {
    return {
      id: user.id,
      username: user.username,
      phone: user.phone,
      email: user.email,
      role: user.role,
      referralCode: user.referralCode,
      level: user.level,
      pvTotal: user.pvTotal,
      status: user.status,
      referrerId: user.referrerId,
      createdAt: user.createdAt,
    };
  }
}
