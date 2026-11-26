import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * 新增操作日志表 audit_logs。
 * 与 src/entities/audit-log.entity.ts 严格对齐（snake_case 列名 + 类型 + 索引）。
 */
export class CreateAuditLog1730000000005 implements MigrationInterface {
  name = 'CreateAuditLog1730000000005';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "audit_logs" (
        "id" BIGSERIAL PRIMARY KEY,
        "admin_id" bigint NOT NULL,
        "action" varchar(64) NOT NULL,
        "module" varchar(64) NOT NULL,
        "description" varchar(500) NOT NULL DEFAULT '',
        "ip" varchar(64),
        "created_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "fk_audit_logs_admin" FOREIGN KEY ("admin_id")
          REFERENCES "users" ("id") ON DELETE CASCADE
      );
    `);
    await queryRunner.query(`CREATE INDEX "idx_audit_logs_admin_id" ON "audit_logs" ("admin_id");`);
    await queryRunner.query(`CREATE INDEX "idx_audit_logs_action" ON "audit_logs" ("action");`);
    await queryRunner.query(`CREATE INDEX "idx_audit_logs_module" ON "audit_logs" ("module");`);
    await queryRunner.query(`CREATE INDEX "idx_audit_logs_created_at" ON "audit_logs" ("created_at");`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX "idx_audit_logs_created_at";`);
    await queryRunner.query(`DROP INDEX "idx_audit_logs_module";`);
    await queryRunner.query(`DROP INDEX "idx_audit_logs_action";`);
    await queryRunner.query(`DROP INDEX "idx_audit_logs_admin_id";`);
    await queryRunner.query(`DROP TABLE "audit_logs";`);
  }
}
