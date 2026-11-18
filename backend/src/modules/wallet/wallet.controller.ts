import { Controller, Get } from '@nestjs/common';

import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { WalletService } from './wallet.service';

/** 钱包路由（全局前缀 /api 下）。 */
@Controller('wallet')
export class WalletController {
  constructor(private readonly walletService: WalletService) {}

  @Get('me')
  me(@CurrentUser('sub') userId: number) {
    return this.walletService.getMyWallet(userId);
  }
}
