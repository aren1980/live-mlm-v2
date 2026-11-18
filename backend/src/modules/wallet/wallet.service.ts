import { HttpStatus, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

import { Wallet } from '../../entities/wallet.entity';
import { BizException } from '../../common/exceptions/business.exception';
import { ErrorCode } from '../../common/constants/error-code.constant';

/**
 * 钱包查询服务：按登录用户返回其佣金钱包（balance / frozen_balance /
 * total_earned / total_withdrawn）。
 */
@Injectable()
export class WalletService {
  constructor(@InjectRepository(Wallet) private readonly walletRepo: Repository<Wallet>) {}

  /** 查询当前用户钱包。 */
  async getMyWallet(userId: number): Promise<Wallet> {
    const wallet = await this.walletRepo.findOne({ where: { userId } });
    if (!wallet) {
      throw new BizException('钱包不存在', ErrorCode.WALLET_NOT_FOUND, HttpStatus.NOT_FOUND);
    }
    return wallet;
  }
}
