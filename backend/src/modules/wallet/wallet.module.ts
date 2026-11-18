import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { Wallet } from '../../entities/wallet.entity';
import { WalletService } from './wallet.service';
import { WalletController } from './wallet.controller';

/** 钱包模块：提供 GET /wallet/me 查询接口。 */
@Module({
  imports: [TypeOrmModule.forFeature([Wallet])],
  controllers: [WalletController],
  providers: [WalletService],
  exports: [WalletService],
})
export class WalletModule {}
