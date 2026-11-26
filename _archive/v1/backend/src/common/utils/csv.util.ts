/**
 * CSV 序列化工具（报表中心导出使用）。
 * 后端直接生成 CSV 字符串，前端以 Blob 下载，避免引入额外依赖。
 */

/** 单单元格转义：含逗号/双引号/换行时用双引号包裹，内部双引号翻倍。 */
export function escapeCsvCell(value: unknown): string {
  const text = value === null || value === undefined ? '' : String(value);
  if (/[",\n\r]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`;
  }
  return text;
}

/**
 * 将表头 + 行数据序列化为 CSV 字符串（CRLF 换行，兼容 Excel）。
 * @param headers 表头列名数组
 * @param rows 数据行二维数组（每行元素数量需与 headers 对齐）
 */
export function toCsv(headers: string[], rows: unknown[][]): string {
  const lines: string[] = [headers.map(escapeCsvCell).join(',')];
  for (const row of rows) {
    lines.push(row.map(escapeCsvCell).join(','));
  }
  return lines.join('\r\n');
}

/** 为 CSV 内容追加 UTF-8 BOM，避免 Excel 打开中文时乱码。 */
export function withBom(csv: string): string {
  return `\uFEFF${csv}`;
}
