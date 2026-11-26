import { randomInt } from 'crypto';

/** 邀请码字符集：去除易混淆字符（0/O、1/I、L 等）。 */
const REFERRAL_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

/** 订单号随机段字符集。 */
const ORDER_NO_RANDOM_ALPHABET = '0123456789';

/**
 * 生成指定长度的随机字符串。
 * 使用 crypto.randomInt 保证均匀随机（安全场景不依赖 Math.random）。
 */
export function randomToken(length: number, alphabet: string): string {
  let result = '';
  for (let i = 0; i < length; i += 1) {
    result += alphabet[randomInt(0, alphabet.length)];
  }
  return result;
}

/** 生成个人邀请码（默认 8 位，唯一性由调用方二次校验）。 */
export function generateReferralCode(length: number = 8): string {
  return randomToken(length, REFERRAL_ALPHABET);
}

/** 生成订单业务单号：ORD + 14 位时间戳 + 6 位随机数字（总长 23，满足 varchar(32)）。 */
export function generateOrderNo(): string {
  const timestamp = new Date()
    .toISOString()
    .replace(/\D/g, '')
    .slice(0, 14);
  return `ORD${timestamp}${randomToken(6, ORDER_NO_RANDOM_ALPHABET)}`;
}
