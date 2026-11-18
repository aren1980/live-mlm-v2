import 'reflect-metadata';
import 'dotenv/config';

import dataSource from '../data-source';
import { runAllSeeds } from './seed-runner';

/** 种子执行入口：`npm run seed:run`。 */
async function bootstrap(): Promise<void> {
  await dataSource.initialize();
  try {
    await runAllSeeds(dataSource);
    console.log('Seed completed.');
  } finally {
    await dataSource.destroy();
  }
}

bootstrap().catch((error: unknown) => {
  console.error('Seed failed:', error);
  process.exit(1);
});
