import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * 初始化 12 张核心表。
 * 金额 numeric(12,2)、比例 numeric(5,4)、PV integer、时间 timestamptz(UTC)。
 * 与 src/entities 下各 Entity 定义严格对齐（snake_case 列名 + 外键 + 唯一约束 + 索引）。
 */
export class CreateCoreTables1730000000000 implements MigrationInterface {
  name = 'CreateCoreTables1730000000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // 1. users（自引用外键需先建表）
    await queryRunner.query(`
      CREATE TABLE "users" (
        "id" BIGSERIAL PRIMARY KEY,
        "username" varchar(64) NOT NULL,
        "phone" varchar(20),
        "email" varchar(128),
        "password_hash" varchar(255) NOT NULL,
        "role" varchar(16) NOT NULL DEFAULT 'member',
        "referral_code" varchar(16) NOT NULL,
        "referrer_id" bigint,
        "level" varchar(8) NOT NULL DEFAULT 'V1',
        "pv_total" integer NOT NULL DEFAULT 0,
        "status" varchar(16) NOT NULL DEFAULT 'active',
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "uq_users_username" UNIQUE ("username"),
        CONSTRAINT "uq_users_phone" UNIQUE ("phone"),
        CONSTRAINT "uq_users_email" UNIQUE ("email"),
        CONSTRAINT "uq_users_referral_code" UNIQUE ("referral_code"),
        CONSTRAINT "fk_users_referrer" FOREIGN KEY ("referrer_id")
          REFERENCES "users" ("id") ON DELETE SET NULL
      );
    `);
    await queryRunner.query(`CREATE INDEX "idx_users_referrer_id" ON "users" ("referrer_id");`);

    // 2. referral_paths
    await queryRunner.query(`
      CREATE TABLE "referral_paths" (
        "id" BIGSERIAL PRIMARY KEY,
        "ancestor_id" bigint NOT NULL,
        "descendant_id" bigint NOT NULL,
        "depth" smallint NOT NULL,
        CONSTRAINT "uq_referral_paths_ancestor_descendant" UNIQUE ("ancestor_id", "descendant_id"),
        CONSTRAINT "fk_referral_paths_ancestor" FOREIGN KEY ("ancestor_id")
          REFERENCES "users" ("id") ON DELETE CASCADE,
        CONSTRAINT "fk_referral_paths_descendant" FOREIGN KEY ("descendant_id")
          REFERENCES "users" ("id") ON DELETE CASCADE
      );
    `);
    await queryRunner.query(
      `CREATE INDEX "idx_referral_paths_ancestor_id" ON "referral_paths" ("ancestor_id");`,
    );
    await queryRunner.query(
      `CREATE INDEX "idx_referral_paths_descendant_id" ON "referral_paths" ("descendant_id");`,
    );

    // 3. products
    await queryRunner.query(`
      CREATE TABLE "products" (
        "id" BIGSERIAL PRIMARY KEY,
        "name" varchar(128) NOT NULL,
        "category" varchar(16) NOT NULL DEFAULT 'product',
        "price" numeric(12,2) NOT NULL,
        "cost_price" numeric(12,2) NOT NULL,
        "pv" integer NOT NULL DEFAULT 0,
        "status" varchar(16) NOT NULL DEFAULT 'on_sale',
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now()
      );
    `);

    // 4. commission_configs
    await queryRunner.query(`
      CREATE TABLE "commission_configs" (
        "id" BIGSERIAL PRIMARY KEY,
        "level" varchar(8) NOT NULL,
        "name" varchar(32) NOT NULL,
        "direct_rate" numeric(5,4) NOT NULL DEFAULT 0.0000,
        "indirect_rate" numeric(5,4) NOT NULL DEFAULT 0.0000,
        "pv_requirement" integer NOT NULL DEFAULT 0,
        "enabled" boolean NOT NULL DEFAULT true,
        CONSTRAINT "uq_commission_configs_level" UNIQUE ("level")
      );
    `);

    // 5. bonus_configs
    await queryRunner.query(`
      CREATE TABLE "bonus_configs" (
        "id" BIGSERIAL PRIMARY KEY,
        "code" varchar(32) NOT NULL,
        "enabled" boolean NOT NULL DEFAULT false,
        "params" jsonb,
        CONSTRAINT "uq_bonus_configs_code" UNIQUE ("code")
      );
    `);

    // 6. orders
    await queryRunner.query(`
      CREATE TABLE "orders" (
        "id" BIGSERIAL PRIMARY KEY,
        "order_no" varchar(32) NOT NULL,
        "user_id" bigint NOT NULL,
        "product_id" bigint NOT NULL,
        "quantity" integer NOT NULL DEFAULT 1,
        "unit_price" numeric(12,2) NOT NULL,
        "total_amount" numeric(12,2) NOT NULL,
        "total_pv" integer NOT NULL DEFAULT 0,
        "status" varchar(16) NOT NULL DEFAULT 'pending',
        "paid_at" timestamptz,
        "completed_at" timestamptz,
        CONSTRAINT "uq_orders_order_no" UNIQUE ("order_no"),
        CONSTRAINT "fk_orders_user" FOREIGN KEY ("user_id")
          REFERENCES "users" ("id") ON DELETE RESTRICT,
        CONSTRAINT "fk_orders_product" FOREIGN KEY ("product_id")
          REFERENCES "products" ("id") ON DELETE RESTRICT
      );
    `);
    await queryRunner.query(`CREATE INDEX "idx_orders_user_id" ON "orders" ("user_id");`);
    await queryRunner.query(`CREATE INDEX "idx_orders_status" ON "orders" ("status");`);

    // 7. commissions
    await queryRunner.query(`
      CREATE TABLE "commissions" (
        "id" BIGSERIAL PRIMARY KEY,
        "order_id" bigint NOT NULL,
        "beneficiary_id" bigint NOT NULL,
        "payer_id" bigint NOT NULL,
        "type" varchar(16) NOT NULL,
        "amount" numeric(12,2) NOT NULL,
        "rate" numeric(5,4) NOT NULL DEFAULT 0.0000,
        "pv" integer NOT NULL DEFAULT 0,
        "level" smallint NOT NULL DEFAULT 0,
        "status" varchar(16) NOT NULL DEFAULT 'pending',
        "settled_at" timestamptz,
        CONSTRAINT "uq_commissions_order_beneficiary_type"
          UNIQUE ("order_id", "beneficiary_id", "type"),
        CONSTRAINT "fk_commissions_order" FOREIGN KEY ("order_id")
          REFERENCES "orders" ("id") ON DELETE RESTRICT,
        CONSTRAINT "fk_commissions_beneficiary" FOREIGN KEY ("beneficiary_id")
          REFERENCES "users" ("id") ON DELETE RESTRICT,
        CONSTRAINT "fk_commissions_payer" FOREIGN KEY ("payer_id")
          REFERENCES "users" ("id") ON DELETE RESTRICT
      );
    `);
    await queryRunner.query(
      `CREATE INDEX "idx_commissions_beneficiary_id" ON "commissions" ("beneficiary_id");`,
    );
    await queryRunner.query(`CREATE INDEX "idx_commissions_status" ON "commissions" ("status");`);

    // 8. wallets
    await queryRunner.query(`
      CREATE TABLE "wallets" (
        "user_id" bigint PRIMARY KEY,
        "balance" numeric(12,2) NOT NULL DEFAULT 0,
        "frozen_balance" numeric(12,2) NOT NULL DEFAULT 0,
        "total_earned" numeric(12,2) NOT NULL DEFAULT 0,
        "total_withdrawn" numeric(12,2) NOT NULL DEFAULT 0,
        CONSTRAINT "fk_wallets_user" FOREIGN KEY ("user_id")
          REFERENCES "users" ("id") ON DELETE CASCADE
      );
    `);

    // 9. withdrawals
    await queryRunner.query(`
      CREATE TABLE "withdrawals" (
        "id" BIGSERIAL PRIMARY KEY,
        "user_id" bigint NOT NULL,
        "amount" numeric(12,2) NOT NULL,
        "balance_before" numeric(12,2),
        "balance_after" numeric(12,2),
        "method" varchar(16) NOT NULL,
        "account_info" varchar(255),
        "status" varchar(16) NOT NULL DEFAULT 'pending',
        "reviewed_by" bigint,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "reviewed_at" timestamptz,
        CONSTRAINT "fk_withdrawals_user" FOREIGN KEY ("user_id")
          REFERENCES "users" ("id") ON DELETE RESTRICT
      );
    `);
    await queryRunner.query(`CREATE INDEX "idx_withdrawals_user_id" ON "withdrawals" ("user_id");`);
    await queryRunner.query(`CREATE INDEX "idx_withdrawals_status" ON "withdrawals" ("status");`);

    // 10. promotion_records
    await queryRunner.query(`
      CREATE TABLE "promotion_records" (
        "id" BIGSERIAL PRIMARY KEY,
        "user_id" bigint NOT NULL,
        "from_level" varchar(8) NOT NULL,
        "to_level" varchar(8) NOT NULL,
        "reason" varchar(64),
        "pv_at_promotion" integer,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "fk_promotion_records_user" FOREIGN KEY ("user_id")
          REFERENCES "users" ("id") ON DELETE CASCADE
      );
    `);
    await queryRunner.query(
      `CREATE INDEX "idx_promotion_records_user_id" ON "promotion_records" ("user_id");`,
    );

    // 11. settlement_tasks
    await queryRunner.query(`
      CREATE TABLE "settlement_tasks" (
        "id" BIGSERIAL PRIMARY KEY,
        "order_id" bigint NOT NULL,
        "status" varchar(16) NOT NULL DEFAULT 'pending',
        "payload" jsonb,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "finished_at" timestamptz,
        CONSTRAINT "uq_settlement_tasks_order_id" UNIQUE ("order_id"),
        CONSTRAINT "fk_settlement_tasks_order" FOREIGN KEY ("order_id")
          REFERENCES "orders" ("id") ON DELETE RESTRICT
      );
    `);

    // 12. risk_blacklist
    await queryRunner.query(`
      CREATE TABLE "risk_blacklist" (
        "id" BIGSERIAL PRIMARY KEY,
        "user_id" bigint NOT NULL,
        "reason" varchar(255),
        "created_by" bigint,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "fk_risk_blacklist_user" FOREIGN KEY ("user_id")
          REFERENCES "users" ("id") ON DELETE CASCADE
      );
    `);
    await queryRunner.query(
      `CREATE INDEX "idx_risk_blacklist_user_id" ON "risk_blacklist" ("user_id");`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    // 逆依赖顺序删除，避免外键约束阻断。
    await queryRunner.query(`DROP TABLE IF EXISTS "risk_blacklist";`);
    await queryRunner.query(`DROP TABLE IF EXISTS "settlement_tasks";`);
    await queryRunner.query(`DROP TABLE IF EXISTS "promotion_records";`);
    await queryRunner.query(`DROP TABLE IF EXISTS "withdrawals";`);
    await queryRunner.query(`DROP TABLE IF EXISTS "wallets";`);
    await queryRunner.query(`DROP TABLE IF EXISTS "commissions";`);
    await queryRunner.query(`DROP TABLE IF EXISTS "orders";`);
    await queryRunner.query(`DROP TABLE IF EXISTS "bonus_configs";`);
    await queryRunner.query(`DROP TABLE IF EXISTS "commission_configs";`);
    await queryRunner.query(`DROP TABLE IF EXISTS "products";`);
    await queryRunner.query(`DROP TABLE IF EXISTS "referral_paths";`);
    await queryRunner.query(`DROP TABLE IF EXISTS "users";`);
  }
}
