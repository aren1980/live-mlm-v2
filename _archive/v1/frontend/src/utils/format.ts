/**
 * 展示格式化工具。
 * 后端金额统一以字符串传输（numeric → string），此处统一兜底为两位小数字符串，
 * 避免 JS 浮点运算带来精度误差。
 */

/** 将金额字符串安全格式化为两位小数（空值兜底 '0.00'）。 */
export function formatMoney(value: string | number | null | undefined): string {
  if (value === null || value === undefined || value === '') {
    return '0.00';
  }
  const num = Number(value);
  if (!Number.isFinite(num)) {
    return '0.00';
  }
  return num.toFixed(2);
}

/** 将 PV 值安全格式化为整数（空值兜底 0）。 */
export function formatPv(value: number | null | undefined): number {
  if (value === null || value === undefined || !Number.isFinite(Number(value))) {
    return 0;
  }
  return Math.trunc(Number(value));
}

/** 时间格式化（ISO 字符串 → YYYY-MM-DD HH:mm），空值兜底 '-'。 */
export function formatDateTime(value: string | null | undefined): string {
  if (!value) {
    return '-';
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return '-';
  }
  const pad = (n: number): string => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(
    date.getHours(),
  )}:${pad(date.getMinutes())}`;
}
