import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * 新增钱包流水表 wallet_transactions。
 * 与 src/entities/wallet-transaction.entity.ts 严格对齐（snake_case 列名 + 类型 + 索引）。
 */
export class CreateWalletTransactions1730000000003 implements MigrationInterface {
  name = 'CreateWalletTransactions1730000000003';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "wallet_transactions" (
        "id" BIGSERIAL PRIMARY KEY,
        "user_id" bigint NOT NULL,
        "type" varchar(16) NOT NULL,
        "amount" numeric(12,2) NOT NULL,
        "balance_after" numeric(12,2) NOT NULL,
        "reason" varchar(255) NOT NULL,
        "ref_type" varchar(32),
        "ref_id" bigint,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "fk_wallet_transactions_user" FOREIGN KEY ("user_id")
          REFERENCES "users" ("id") ON DELETE CASCADE
      );
    `);
    await queryRunner.query(
      `CREATE INDEX "idx_wallet_transactions_user_id" ON "wallet_transactions" ("user_id");`,
    );
    await queryRunner.query(
      `CREATE INDEX "idx_wallet_transactions_type" ON "wallet_transactions" ("type");`,
    );
    await queryRunner.query(
      `CREATE INDEX "idx_wallet_transactions_created_at" ON "wallet_transactions" ("created_at");`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX "idx_wallet_transactions_created_at";`);
    await queryRunner.query(`DROP INDEX "idx_wallet_transactions_type";`);
    await queryRunner.query(`DROP INDEX "idx_wallet_transactions_user_id";`);
    await queryRunner.query(`DROP TABLE "wallet_transactions";`);
  }
}
