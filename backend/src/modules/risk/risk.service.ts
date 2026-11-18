import { HttpStatus, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

import { RiskBlacklist } from '../../entities/risk-blacklist.entity';
import { User } from '../../entities/user.entity';
import { UserStatus } from '../../common/enums';
import { BizException } from '../../common/exceptions/business.exception';
import { ErrorCode } from '../../common/constants/error-code.constant';

/**
 * 风控服务（P1 骨架）：黑名单查询/标记。
 * 被拉黑用户状态置为 blacklisted，由 JwtStrategy 在下次请求时拦截。
 */
@Injectable()
export class RiskService {
  constructor(
    @InjectRepository(RiskBlacklist) private readonly blacklistRepo: Repository<RiskBlacklist>,
    @InjectRepository(User) private readonly userRepo: Repository<User>,
  ) {}

  /** 查询用户是否在黑名单。 */
  async isBlacklisted(userId: number): Promise<boolean> {
    const entry = await this.blacklistRepo.findOne({ where: { userId } });
    return entry !== null;
  }

  /** 标记黑名单：写入黑名单并冻结用户状态。 */
  async markBlacklist(userId: number, reason: string | null, operatorId: number): Promise<RiskBlacklist> {
    const user = await this.userRepo.findOne({ where: { id: userId } });
    if (!user) {
      throw new BizException('用户不存在', ErrorCode.USER_NOT_FOUND, HttpStatus.NOT_FOUND);
    }

    user.status = UserStatus.BLACKLISTED;
    await this.userRepo.save(user);

    return this.blacklistRepo.save(
      this.blacklistRepo.create({ userId, reason, createdBy: operatorId }),
    );
  }

  /** 黑名单列表。 */
  async list(): Promise<RiskBlacklist[]> {
    return this.blacklistRepo.find({ order: { id: 'DESC' } });
  }
}
