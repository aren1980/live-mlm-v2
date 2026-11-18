import { IsIn, IsOptional, IsString, Matches, MaxLength } from 'class-validator';
import { WithdrawalMethod } from '../../../common/enums';

/** 提现申请请求体。金额以字符串传输，避免浮点精度损失。 */
export class ApplyWithdrawalDto {
  /** 提现金额（字符串，最多 2 位小数）。 */
  @IsString()
  @Matches(/^\d+(\.\d{1,2})?$/, { message: '金额格式不正确（最多两位小数）' })
  amount: string;

  /** 提现方式。 */
  @IsIn(Object.values(WithdrawalMethod))
  method: WithdrawalMethod;

  /** 收款账号（脱敏），可空。 */
  @IsOptional()
  @IsString()
  @MaxLength(255)
  accountInfo?: string;
}
