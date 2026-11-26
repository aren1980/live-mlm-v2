import { Controller, Get, Query } from '@nestjs/common';

import { Roles } from '../../common/decorators/roles.decorator';
import { UserRole } from '../../common/enums';
import { WalletService } from './wallet.service';
import { QueryWalletTransactionDto } from './dto/query-wallet-transaction.dto';

/** 钱包管理路由（全局前缀 /api 下），仅 admin 可访问。 */
@Controller('admin/wallet')
@Roles(UserRole.ADMIN)
export class AdminWalletController {
  constructor(private readonly walletService: WalletService) {}

  @Get('transactions')
  transactions(@Query() query: QueryWalletTransactionDto) {
    return this.walletService.adminListTransactions(query);
  }
}
