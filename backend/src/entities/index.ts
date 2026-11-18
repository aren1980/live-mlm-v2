import { User } from './user.entity';
import { ReferralPath } from './referral-path.entity';
import { Product } from './product.entity';
import { CommissionConfig } from './commission-config.entity';
import { BonusConfig } from './bonus-config.entity';
import { Order } from './order.entity';
import { Commission } from './commission.entity';
import { Wallet } from './wallet.entity';
import { Withdrawal } from './withdrawal.entity';
import { PromotionRecord } from './promotion-record.entity';
import { SettlementTask } from './settlement-task.entity';
import { RiskBlacklist } from './risk-blacklist.entity';
import { WalletTransaction } from './wallet-transaction.entity';
import { Message } from './message.entity';
import { AuditLog } from './audit-log.entity';
import { Ticket } from './ticket.entity';
import { TicketReply } from './ticket-reply.entity';

export {
  User,
  ReferralPath,
  Product,
  CommissionConfig,
  BonusConfig,
  Order,
  Commission,
  Wallet,
  Withdrawal,
  PromotionRecord,
  SettlementTask,
  RiskBlacklist,
  WalletTransaction,
  Message,
  AuditLog,
  Ticket,
  TicketReply,
};

/** 全量实体注册表（供 TypeOrmModule.forFeature 或 DataSource 显式加载使用）。 */
export const entities = [
  User,
  ReferralPath,
  Product,
  CommissionConfig,
  BonusConfig,
  Order,
  Commission,
  Wallet,
  Withdrawal,
  PromotionRecord,
  SettlementTask,
  RiskBlacklist,
  WalletTransaction,
  Message,
  AuditLog,
  Ticket,
  TicketReply,
];
