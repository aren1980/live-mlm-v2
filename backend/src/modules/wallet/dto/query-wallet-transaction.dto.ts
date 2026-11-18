import { IsIn, IsInt, IsOptional, Max, Min } from 'class-validator';
import { Type } from 'class-transformer';
import { WalletTransactionType } from '../../../common/enums';

/** 钱包流水查询参数（会员/管理员共用，userId 仅供 admin 使用）。 */
export class QueryWalletTransactionDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number = 1;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  pageSize?: number = 20;

  @IsOptional()
  @IsIn(Object.values(WalletTransactionType))
  type?: WalletTransactionType;

  /** 按用户筛选（仅 admin 有效）。 */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  userId?: number;
}
