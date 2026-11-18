import * as bcrypt from 'bcrypt';
import { DataSource } from 'typeorm';

import { MessageType, UserStatus } from '../common/enums';
import { BonusConfig } from '../entities/bonus-config.entity';
import { CommissionConfig } from '../entities/commission-config.entity';
import { Message } from '../entities/message.entity';
import { User } from '../entities/user.entity';
import { Wallet } from '../entities/wallet.entity';
import { ADMIN_SEED, BONUS_CONFIG_SEEDS, COMMISSION_CONFIG_SEEDS } from './seed-data';

/** 演示公告（seed 时写入，幂等跳过）。 */
const DEMO_ANNOUNCEMENTS: { title: string; content: string }[] = [
  {
    title: '欢迎加入 MLM 分销系统',
    content: '欢迎使用 MLM 分销系统！请在「我的团队」查看推荐关系，在「我的佣金」查看收益明细。',
  },
  {
    title: '佣金冷静期说明',
    content: '根据合规要求，佣金将进入 7 天冷静期，冷静期结束后自动解冻到可提现余额。',
  },
  {
    title: '提现规则提醒',
    content: '提现最低金额 100 元，手续费率 1%，审核通过后打款到您的收款账户。',
  },
];

/** 写入职级佣金比例配置（以 level 为冲突键 upsert，保持与模板一致）。 */
async function seedCommissionConfigs(dataSource: DataSource): Promise<void> {
  const repo = dataSource.getRepository(CommissionConfig);
  await repo.upsert(COMMISSION_CONFIG_SEEDS, { conflictPaths: ['level'] });
  console.log(`[seed] commission_configs: ${COMMISSION_CONFIG_SEEDS.length} rows upserted`);
}

/** 写入可选奖金开关（以 code 为冲突键，已存在则跳过，避免覆盖后台手工调整）。 */
async function seedBonusConfigs(dataSource: DataSource): Promise<void> {
  const repo = dataSource.getRepository(BonusConfig);
  await repo
    .createQueryBuilder()
    .insert()
    // jsonb 列的 Record<string, unknown> 与 TypeORM QueryDeepPartial 类型不兼容，边界处显式断言
    .values(BONUS_CONFIG_SEEDS as any[])
    .orIgnore()
    .execute();
  console.log(`[seed] bonus_configs: ${BONUS_CONFIG_SEEDS.length} rows ensured`);
}

/** 写入默认管理员账号及其钱包（幂等：已存在则跳过，不重置密码）。 */
async function seedAdminUser(dataSource: DataSource): Promise<void> {
  const passwordHash = await bcrypt.hash(ADMIN_SEED.password, 10);
  const userRepo = dataSource.getRepository(User);

  await userRepo
    .createQueryBuilder()
    .insert()
    .values({
      username: ADMIN_SEED.username,
      phone: ADMIN_SEED.phone,
      email: ADMIN_SEED.email,
      passwordHash,
      role: ADMIN_SEED.role,
      referralCode: ADMIN_SEED.referralCode,
      level: ADMIN_SEED.level,
      pvTotal: 0,
      status: UserStatus.ACTIVE,
    })
    .orIgnore()
    .execute();

  const admin = await userRepo.findOneBy({ username: ADMIN_SEED.username });
  if (admin) {
    await dataSource
      .getRepository(Wallet)
      .createQueryBuilder()
      .insert()
      .values({
        userId: admin.id,
        balance: '0.00',
        frozenBalance: '0.00',
        totalEarned: '0.00',
        totalWithdrawn: '0.00',
      })
      .orIgnore()
      .execute();
  }
  console.log(`[seed] admin user: ${admin ? 'ensured' : 'not created'}`);
}

/** 写入演示公告（幂等：以首条公告标题为标记，已存在则跳过）。 */
async function seedMessages(dataSource: DataSource): Promise<void> {
  const repo = dataSource.getRepository(Message);
  const existing = await repo.findOneBy({ title: DEMO_ANNOUNCEMENTS[0].title });
  if (existing) {
    console.log('[seed] messages: 演示公告已存在，跳过');
    return;
  }

  await repo.save(
    DEMO_ANNOUNCEMENTS.map((item) =>
      repo.create({
        userId: null,
        type: MessageType.ANNOUNCEMENT,
        title: item.title,
        content: item.content,
        isRead: false,
      }),
    ),
  );
  console.log(`[seed] messages: ${DEMO_ANNOUNCEMENTS.length} 条公告已写入`);
}

/** 按顺序执行全部种子。 */
export async function runAllSeeds(dataSource: DataSource): Promise<void> {
  await seedCommissionConfigs(dataSource);
  await seedBonusConfigs(dataSource);
  await seedAdminUser(dataSource);
  await seedMessages(dataSource);
}
