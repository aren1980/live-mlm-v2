import { Decimal } from 'decimal.js';
import type { ValueTransformer } from 'typeorm';

/**
 * 金额/比例专用 ValueTransformer。
 *
 * 数据库列使用 numeric(p, s)，JS 侧统一以 `string` 传输，
 * 所有转换经由 decimal.js 完成，禁止原生 number/float 参与金额运算。
 */
export class DecimalTransformer implements ValueTransformer {
  constructor(private readonly scale: number = 2) {}

  /** JS → DB：将 string/number/Decimal 规范化为定长小数。 */
  to(value: string | number | Decimal | null | undefined): string | null {
    if (value === null || value === undefined) {
      return null;
    }
    return new Decimal(value).toFixed(this.scale);
  }

  /** DB → JS：将 numeric 读取结果规范化为定长字符串。 */
  from(value: string | number | null | undefined): string | null {
    if (value === null || value === undefined) {
      return null;
    }
    return new Decimal(value).toFixed(this.scale);
  }
}

/** 金额列：numeric(12,2)。 */
export const moneyTransformer = new DecimalTransformer(2);

/** 比例列：numeric(5,4)，如 0.1000 表示 10%。 */
export const rateTransformer = new DecimalTransformer(4);
