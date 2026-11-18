import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { Wallet } from '../../entities/wallet.entity';
import { WalletTransaction } from '../../entities/wallet-transaction.entity';
import { Withdrawal } from '../../entities/withdrawal.entity';
import { BonusConfig } from '../../entities/bonus-config.entity';
import { AuditModule } from '../audit/audit.module';
import { WithdrawalService } from './withdrawal.service';
import { WithdrawalController } from './withdrawal.controller';

/** 提现模块。 */
@Module({
  imports: [TypeOrmModule.forFeature([Wallet, WalletTransaction, Withdrawal, BonusConfig]), AuditModule],
  controllers: [WithdrawalController],
  providers: [WithdrawalService],
  exports: [WithdrawalService],
})
export class WithdrawalModule {}
