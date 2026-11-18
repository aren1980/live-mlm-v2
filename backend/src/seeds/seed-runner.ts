import * as bcrypt from 'bcrypt';
import { DataSource } from 'typeorm';

import { UserStatus } from '../common/enums';
import { BonusConfig } from '../entities/bonus-config.entity';
import { CommissionConfig } from '../entities/commission-config.entity';
import { User } from '../entities/user.entity';
import { Wallet } from '../entities/wallet.entity';
import { ADMIN_SEED, BONUS_CONFIG_SEEDS, COMMISSION_CONFIG_SEEDS } from './seed-data';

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

/** 按顺序执行全部种子。 */
export async function runAllSeeds(dataSource: DataSource): Promise<void> {
  await seedCommissionConfigs(dataSource);
  await seedBonusConfigs(dataSource);
  await seedAdminUser(dataSource);
}
