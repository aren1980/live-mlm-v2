import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * 新增消息/公告表 messages。
 * 与 src/entities/message.entity.ts 严格对齐（snake_case 列名 + 类型 + 索引）。
 */
export class CreateMessages1730000000004 implements MigrationInterface {
  name = 'CreateMessages1730000000004';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "messages" (
        "id" BIGSERIAL PRIMARY KEY,
        "user_id" bigint,
        "type" varchar(16) NOT NULL DEFAULT 'notification',
        "title" varchar(255) NOT NULL,
        "content" text NOT NULL,
        "is_read" boolean NOT NULL DEFAULT false,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "fk_messages_user" FOREIGN KEY ("user_id")
          REFERENCES "users" ("id") ON DELETE CASCADE
      );
    `);
    await queryRunner.query(`CREATE INDEX "idx_messages_user_id" ON "messages" ("user_id");`);
    await queryRunner.query(`CREATE INDEX "idx_messages_type" ON "messages" ("type");`);
    await queryRunner.query(`CREATE INDEX "idx_messages_is_read" ON "messages" ("is_read");`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX "idx_messages_is_read";`);
    await queryRunner.query(`DROP INDEX "idx_messages_type";`);
    await queryRunner.query(`DROP INDEX "idx_messages_user_id";`);
    await queryRunner.query(`DROP TABLE "messages";`);
  }
}
