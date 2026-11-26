import { HttpStatus, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { FindOptionsWhere, Repository } from 'typeorm';

import { Wallet } from '../../entities/wallet.entity';
import { WalletTransaction } from '../../entities/wallet-transaction.entity';
import { BizException } from '../../common/exceptions/business.exception';
import { ErrorCode } from '../../common/constants/error-code.constant';
import { QueryWalletTransactionDto } from './dto/query-wallet-transaction.dto';

/** 钱包流水分页结果。 */
export interface PaginatedWalletTransactions {
  items: WalletTransaction[];
  total: number;
  page: number;
  pageSize: number;
}

/**
 * 钱包查询服务：按登录用户返回其佣金钱包（balance / frozen_balance /
 * total_earned / total_withdrawn），并支持钱包流水查询。
 */
@Injectable()
export class WalletService {
  constructor(
    @InjectRepository(Wallet) private readonly walletRepo: Repository<Wallet>,
    @InjectRepository(WalletTransaction)
    private readonly walletTransactionRepo: Repository<WalletTransaction>,
  ) {}

  /** 查询当前用户钱包。 */
  async getMyWallet(userId: number): Promise<Wallet> {
    const wallet = await this.walletRepo.findOne({ where: { userId } });
    if (!wallet) {
      throw new BizException('钱包不存在', ErrorCode.WALLET_NOT_FOUND, HttpStatus.NOT_FOUND);
    }
    return wallet;
  }

  /** 会员查询本人流水（分页 + type 筛选）。 */
  async listTransactions(
    userId: number,
    query: QueryWalletTransactionDto,
  ): Promise<PaginatedWalletTransactions> {
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 20;

    const where: FindOptionsWhere<WalletTransaction> = { userId };
    if (query.type) {
      where.type = query.type;
    }

    const [items, total] = await this.walletTransactionRepo.findAndCount({
      where,
      order: { id: 'DESC' },
      skip: (page - 1) * pageSize,
      take: pageSize,
    });
    return { items, total, page, pageSize };
  }

  /** admin 查询全部流水（可按 userId / type 筛选）。 */
  async adminListTransactions(
    query: QueryWalletTransactionDto,
  ): Promise<PaginatedWalletTransactions> {
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 20;

    const where: FindOptionsWhere<WalletTransaction> = {};
    if (query.userId) {
      where.userId = query.userId;
    }
    if (query.type) {
      where.type = query.type;
    }

    const [items, total] = await this.walletTransactionRepo.findAndCount({
      where,
      order: { id: 'DESC' },
      skip: (page - 1) * pageSize,
      take: pageSize,
    });
    return { items, total, page, pageSize };
  }
}
