import 'reflect-metadata';
import 'dotenv/config';
import * as bcrypt from 'bcrypt';
import { DataSource } from 'typeorm';

import dataSource from '../data-source';
import {
  CommissionStatus,
  CommissionType,
  Level,
  OrderStatus,
  ProductCategory,
  ProductStatus,
  UserRole,
  UserStatus,
  WalletTransactionType,
  WithdrawalMethod,
  WithdrawalStatus,
} from '../common/enums';
import { Commission } from '../entities/commission.entity';
import { Order } from '../entities/order.entity';
import { Product } from '../entities/product.entity';
import { ReferralPath } from '../entities/referral-path.entity';
import { User } from '../entities/user.entity';
import { Wallet } from '../entities/wallet.entity';
import { WalletTransaction } from '../entities/wallet-transaction.entity';
import { Withdrawal } from '../entities/withdrawal.entity';

/**
 * 演示数据种子：造 6 商品 / 20 会员（V1-V5 推荐链）/ 50 订单 / 佣金 / 钱包 / 提现，
 * 让管理看板、会员管理、报表、佣金发放等页面有真实数据可看。
 * 执行：npm run seed:demo（幂等：已存在演示数据则跳过，避免重复）。
 */

const PASSWORD_HASH_CACHE = 'demo_done_marker';

/** 随机取整。 */
function randInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

/** 生成一个日期：now 往前 offsetDays 天，加随机小时。 */
function dateAgo(offsetDays: number, hourJitter = 0): Date {
  const d = new Date();
  d.setDate(d.getDate() - offsetDays);
  d.setHours(9 + hourJitter, randInt(0, 59), 0, 0);
  return d;
}

/** 判断是否已有演示数据（以是否已存在 member01 为准）。 */
async function demoExists(ds: DataSource): Promise<boolean> {
  const u = await ds.getRepository(User).findOneBy({ username: 'member01' });
  return !!u;
}

export async function seedDemoData(ds: DataSource): Promise<void> {
  if (await demoExists(ds)) {
    console.log('[demo] 演示数据已存在，跳过（如需重造请先清空相关表）');
    return;
  }

  const userRepo = ds.getRepository(User);
  const walletRepo = ds.getRepository(Wallet);
  const walletTransactionRepo = ds.getRepository(WalletTransaction);
  const productRepo = ds.getRepository(Product);
  const orderRepo = ds.getRepository(Order);
  const commissionRepo = ds.getRepository(Commission);
  const referralRepo = ds.getRepository(ReferralPath);
  const withdrawalRepo = ds.getRepository(Withdrawal);

  const hash = await bcrypt.hash('demo123456', 10);

  // ---------- 1. 商品 ----------
  const products = await productRepo.save([
    { name: '深海鱼油软胶囊', category: ProductCategory.PRODUCT, price: '298.00', costPrice: '150.00', pv: 298, status: ProductStatus.ON_SALE, sort: 100, description: '高纯度 Omega-3，呵护心脑血管', coverImage: '', images: [], isCommissionEnabled: true, purchaseLimit: 0 },
    { name: '益生菌复合粉', category: ProductCategory.PRODUCT, price: '398.00', costPrice: '200.00', pv: 398, status: ProductStatus.ON_SALE, sort: 90, description: '调节肠道菌群平衡', coverImage: '', images: [], isCommissionEnabled: true, purchaseLimit: 0 },
    { name: '胶原蛋白肽饮', category: ProductCategory.PRODUCT, price: '588.00', costPrice: '280.00', pv: 588, status: ProductStatus.ON_SALE, sort: 80, description: '小分子易吸收，焕活肌肤', coverImage: '', images: [], isCommissionEnabled: true, purchaseLimit: 0 },
    { name: '轻断食营养套餐', category: ProductCategory.PRODUCT, price: '1280.00', costPrice: '600.00', pv: 1280, status: ProductStatus.ON_SALE, sort: 70, description: '一个月量，科学减脂', coverImage: '', images: [], isCommissionEnabled: true, purchaseLimit: 5 },
    { name: '财商入门训练营', category: ProductCategory.COURSE, price: '999.00', costPrice: '0.00', pv: 999, status: ProductStatus.ON_SALE, sort: 60, description: '7 天财商启蒙直播课', coverImage: '', images: [], isCommissionEnabled: true, purchaseLimit: 0 },
    { name: '私域流量变现课', category: ProductCategory.COURSE, price: '1999.00', costPrice: '0.00', pv: 1999, status: ProductStatus.ON_SALE, sort: 50, description: '从 0 到 1 搭建私域变现体系', coverImage: '', images: [], isCommissionEnabled: true, purchaseLimit: 0 },
  ]);

  // ---------- 2. 会员（20 人，形成推荐链） ----------
  // 推荐链设计：admin 是根；member01-19 形成树状结构
  // 层级：V5=1, V4=2, V3=4, V2=5, V1=8
  const levelPlan: { username: string; level: Level; referrer: string | null }[] = [
    { username: 'member01', level: Level.V5, referrer: null },
    { username: 'member02', level: Level.V4, referrer: 'member01' },
    { username: 'member03', level: Level.V4, referrer: 'member01' },
    { username: 'member04', level: Level.V3, referrer: 'member02' },
    { username: 'member05', level: Level.V3, referrer: 'member02' },
    { username: 'member06', level: Level.V3, referrer: 'member03' },
    { username: 'member07', level: Level.V3, referrer: 'member03' },
    { username: 'member08', level: Level.V2, referrer: 'member04' },
    { username: 'member09', level: Level.V2, referrer: 'member04' },
    { username: 'member10', level: Level.V2, referrer: 'member05' },
    { username: 'member11', level: Level.V2, referrer: 'member06' },
    { username: 'member12', level: Level.V2, referrer: 'member07' },
    { username: 'member13', level: Level.V1, referrer: 'member08' },
    { username: 'member14', level: Level.V1, referrer: 'member08' },
    { username: 'member15', level: Level.V1, referrer: 'member09' },
    { username: 'member16', level: Level.V1, referrer: 'member10' },
    { username: 'member17', level: Level.V1, referrer: 'member11' },
    { username: 'member18', level: Level.V1, referrer: 'member12' },
    { username: 'member19', level: Level.V1, referrer: 'member12' },
    { username: 'member20', level: Level.V1, referrer: 'member01' },
  ];

  const users: User[] = [];
  const usernameToUser = new Map<string, User>();

  for (const p of levelPlan) {
    const referrer = p.referrer ? usernameToUser.get(p.referrer) : null;
    const u = await userRepo.save({
      username: p.username,
      phone: `138${String(randInt(10000000, 99999999))}`,
      email: `${p.username}@demo.com`,
      passwordHash: hash,
      role: UserRole.MEMBER,
      referralCode: `REF${p.username.toUpperCase()}`,
      referrerId: referrer ? referrer.id : null,
      level: p.level,
      pvTotal: p.level === Level.V5 ? 25000 : p.level === Level.V4 ? 8000 : p.level === Level.V3 ? 2500 : p.level === Level.V2 ? 500 : randInt(0, 400),
      status: UserStatus.ACTIVE,
    });
    users.push(u);
    usernameToUser.set(p.username, u);
  }

  // 写闭包表 referral_paths（depth 1 直接，depth 2 间接）
  for (const p of levelPlan) {
    const u = usernameToUser.get(p.username)!;
    if (p.referrer) {
      const r1 = usernameToUser.get(p.referrer)!;
      await referralRepo.save({ ancestorId: r1.id, descendantId: u.id, depth: 1 });
      // depth 2：推荐人的推荐人
      const r2 = users.find((x) => x.id === r1.referrerId);
      if (r2) {
        await referralRepo.save({ ancestorId: r2.id, descendantId: u.id, depth: 2 });
      }
    }
  }

  // ---------- 3. 钱包 ----------
  for (const u of users) {
    await walletRepo.save({
      userId: u.id,
      balance: (randInt(0, 2000) / 100).toFixed(2),
      frozenBalance: (randInt(0, 800) / 100).toFixed(2),
      totalEarned: (randInt(500, 20000) / 100).toFixed(2),
      totalWithdrawn: (randInt(0, 3000) / 100).toFixed(2),
    });
  }

  // ---------- 3.5 钱包流水（为演示钱包页造数据） ----------
  for (const u of users) {
    const wallet = await walletRepo.findOneBy({ userId: u.id });
    const balanceNow = wallet?.balance ?? '0.00';
    await walletTransactionRepo.save([
      {
        userId: u.id,
        type: WalletTransactionType.CREDIT,
        amount: (randInt(100, 3000) / 100).toFixed(2),
        balanceAfter: balanceNow,
        reason: '佣金解冻入账',
        refType: 'commission',
        refId: null,
      },
      {
        userId: u.id,
        type: WalletTransactionType.DEBIT,
        amount: (randInt(50, 800) / 100).toFixed(2),
        balanceAfter: balanceNow,
        reason: '提现申请扣款',
        refType: 'withdrawal',
        refId: null,
      },
    ]);
  }

  // ---------- 4. 订单（50 笔，近 30 天） ----------
  const orders: Order[] = [];
  for (let i = 0; i < 50; i++) {
    const product = products[randInt(0, products.length - 1)];
    const user = users[randInt(0, users.length - 1)];
    const quantity = randInt(1, 3);
    const totalAmount = (Number(product.price) * quantity).toFixed(2);
    const totalPv = product.pv * quantity;
    const daysAgo = randInt(0, 29);
    // 大部分 completed，少量 pending / paid / cancelled
    const statusRoll = randInt(1, 10);
    const status = statusRoll <= 7 ? OrderStatus.COMPLETED : statusRoll <= 8 ? OrderStatus.PAID : statusRoll <= 9 ? OrderStatus.PENDING : OrderStatus.CANCELLED;
    const paidAt = status === OrderStatus.PENDING || status === OrderStatus.CANCELLED ? null : dateAgo(daysAgo, randInt(0, 6));
    const completedAt = status === OrderStatus.COMPLETED ? dateAgo(daysAgo, randInt(0, 6)) : null;

    const o = await orderRepo.save({
      orderNo: `ORD${Date.now()}${i}${randInt(100, 999)}`,
      userId: user.id,
      productId: product.id,
      quantity,
      unitPrice: product.price,
      totalAmount,
      totalPv,
      status,
      paidAt,
      completedAt,
    });
    orders.push(o);
  }

  // ---------- 5. 佣金（为 completed 订单生成） ----------
  const completedOrders = orders.filter((o) => o.status === OrderStatus.COMPLETED);
  const typePool: CommissionType[] = [CommissionType.RETAIL, CommissionType.DIRECT, CommissionType.INDIRECT, CommissionType.DIFFERENTIAL];

  for (const o of completedOrders) {
    // 零售利润给下单人本人
    const buyer = users.find((u) => u.id === o.userId)!;
    const retailAmount = ((Number(o.totalAmount)) * 0.15).toFixed(2); // 示例零售利润约 15%
    const cStatus = randInt(1, 4) <= 2 ? CommissionStatus.SETTLED : CommissionStatus.FROZEN; // 一半已结算一半冻结

    await commissionRepo.save({
      orderId: o.id,
      beneficiaryId: buyer.id,
      payerId: buyer.id,
      type: CommissionType.RETAIL,
      amount: retailAmount,
      rate: '0.1500',
      pv: o.totalPv,
      level: 0,
      status: cStatus,
      settledAt: cStatus === CommissionStatus.SETTLED ? o.completedAt : null,
    });

    // 直推/间推佣金给上级
    const referrer = users.find((u) => u.id === buyer.referrerId);
    if (referrer) {
      const directAmount = (Number(o.totalAmount) * 0.10).toFixed(2);
      await commissionRepo.save({
        orderId: o.id,
        beneficiaryId: referrer.id,
        payerId: buyer.id,
        type: CommissionType.DIRECT,
        amount: directAmount,
        rate: '0.1000',
        pv: o.totalPv,
        level: 1,
        status: cStatus,
        settledAt: cStatus === CommissionStatus.SETTLED ? o.completedAt : null,
      });

      const referrer2 = users.find((u) => u.id === referrer.referrerId);
      if (referrer2) {
        const indirectAmount = (Number(o.totalAmount) * 0.05).toFixed(2);
        await commissionRepo.save({
          orderId: o.id,
          beneficiaryId: referrer2.id,
          payerId: buyer.id,
          type: CommissionType.INDIRECT,
          amount: indirectAmount,
          rate: '0.0500',
          pv: o.totalPv,
          level: 2,
          status: cStatus,
          settledAt: cStatus === CommissionStatus.SETTLED ? o.completedAt : null,
        });
      }
    }
  }

  // ---------- 6. 提现记录（少量） ----------
  for (let i = 0; i < 8; i++) {
    const u = users[randInt(0, users.length - 1)];
    const amount = (randInt(100, 2000) / 100).toFixed(2);
    const st = i % 3 === 0 ? WithdrawalStatus.PAID : i % 3 === 1 ? WithdrawalStatus.APPROVED : WithdrawalStatus.PENDING;
    const w = await withdrawalRepo.save({
      userId: u.id,
      amount,
      balanceBefore: amount,
      balanceAfter: '0.00',
      method: WithdrawalMethod.BANK,
      accountInfo: '6222 **** 8888',
      status: st,
    });
    // created_at 是自动列，save 后再手动分散时间（近 25 天内）
    await withdrawalRepo.update(w.id, { createdAt: dateAgo(randInt(1, 25), randInt(0, 6)) } as any);
  }

  console.log('[demo] 演示数据造入完成：商品 6 / 会员 20 / 订单 50 / 佣金（completed 订单）/ 提现 8 / 钱包流水');
}

async function bootstrap(): Promise<void> {
  await dataSource.initialize();
  try {
    await seedDemoData(dataSource);
    console.log('Demo seed completed.');
  } finally {
    await dataSource.destroy();
  }
}

bootstrap().catch((error: unknown) => {
  console.error('Demo seed failed:', error);
  process.exit(1);
});
