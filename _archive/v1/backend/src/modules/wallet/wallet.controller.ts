import { Controller, Get, Query } from '@nestjs/common';

import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { WalletService } from './wallet.service';
import { QueryWalletTransactionDto } from './dto/query-wallet-transaction.dto';

/** 钱包路由（全局前缀 /api 下）。 */
@Controller('wallet')
export class WalletController {
  constructor(private readonly walletService: WalletService) {}

  @Get('me')
  me(@CurrentUser('sub') userId: number) {
    return this.walletService.getMyWallet(userId);
  }

  @Get('transactions')
  transactions(
    @CurrentUser('sub') userId: number,
    @Query() query: QueryWalletTransactionDto,
  ) {
    return this.walletService.listTransactions(userId, query);
  }
}
