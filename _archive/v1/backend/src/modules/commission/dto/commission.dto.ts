import { CommissionStatus, CommissionType } from '../../../common/enums';

/**
 * 佣金计算引擎的输出 DTO（纯数据，不写库）。
 * 由 SettlementService 负责落库到 commissions 表，故字段与实体对齐：
 * - amount/rate 一律为 decimal.js 规范化的字符串（金额 2 位、比例 4 位小数）。
 * - level 表示结算层级：0=零售利润（本人）、1=一级、2=二级。
 * - status 由引擎统一置为 frozen（冷静期冻结），落库后由解冻任务转为 settled。
 */
export interface CommissionDTO {
  /** 佣金受益人用户 ID。 */
  beneficiaryId: number;
  /** 产生业绩的下单人（payer）。 */
  payerId: number;
  /** 佣金类型。 */
  type: CommissionType;
  /** 佣金金额 = 实际销售额 × 比例（或零售差价），保留 2 位小数。 */
  amount: string;
  /** 使用的比例（零售利润为差价/零售价），保留 4 位小数。 */
  rate: string;
  /** 关联 PV。 */
  pv: number;
  /** 结算层级（0/1/2）。 */
  level: number;
  /** 佣金状态（引擎输出固定为 frozen）。 */
  status: CommissionStatus;
}
