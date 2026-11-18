import { escapeCsvCell, toCsv, withBom } from './csv.util';

describe('csv.util', () => {
  it('escapeCsvCell：普通值原样返回', () => {
    expect(escapeCsvCell('abc')).toBe('abc');
    expect(escapeCsvCell(123)).toBe('123');
    expect(escapeCsvCell(null)).toBe('');
    expect(escapeCsvCell(undefined)).toBe('');
  });

  it('escapeCsvCell：含逗号/引号/换行时转义', () => {
    expect(escapeCsvCell('a,b')).toBe('"a,b"');
    expect(escapeCsvCell('a"b')).toBe('"a""b"');
    expect(escapeCsvCell('a\nb')).toBe('"a\nb"');
  });

  it('toCsv：生成表头与数据行（CRLF 换行）', () => {
    const csv = toCsv(
      ['name', 'amount'],
      [
        ['张三', '1.00'],
        ['a,b', '2.00'],
      ],
    );
    expect(csv).toBe('name,amount\r\n张三,1.00\r\n"a,b",2.00');
  });

  it('withBom：追加 UTF-8 BOM', () => {
    expect(withBom('abc')).toBe('\uFEFFabc');
  });
});
