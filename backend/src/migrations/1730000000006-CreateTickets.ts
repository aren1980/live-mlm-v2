import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * 新增客服工单表 tickets 与回复表 ticket_replies。
 * 与 src/entities/ticket.entity.ts / ticket-reply.entity.ts 严格对齐。
 */
export class CreateTickets1730000000006 implements MigrationInterface {
  name = 'CreateTickets1730000000006';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "tickets" (
        "id" BIGSERIAL PRIMARY KEY,
        "user_id" bigint NOT NULL,
        "subject" varchar(255) NOT NULL,
        "content" text NOT NULL,
        "status" varchar(16) NOT NULL DEFAULT 'open',
        "priority" varchar(16) NOT NULL DEFAULT 'medium',
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        "closed_at" timestamptz,
        CONSTRAINT "fk_tickets_user" FOREIGN KEY ("user_id")
          REFERENCES "users" ("id") ON DELETE CASCADE
      );
    `);
    await queryRunner.query(`CREATE INDEX "idx_tickets_user_id" ON "tickets" ("user_id");`);
    await queryRunner.query(`CREATE INDEX "idx_tickets_status" ON "tickets" ("status");`);

    await queryRunner.query(`
      CREATE TABLE "ticket_replies" (
        "id" BIGSERIAL PRIMARY KEY,
        "ticket_id" bigint NOT NULL,
        "replier_id" bigint NOT NULL,
        "replier_role" varchar(16) NOT NULL DEFAULT 'member',
        "content" text NOT NULL,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "fk_ticket_replies_ticket" FOREIGN KEY ("ticket_id")
          REFERENCES "tickets" ("id") ON DELETE CASCADE,
        CONSTRAINT "fk_ticket_replies_user" FOREIGN KEY ("replier_id")
          REFERENCES "users" ("id") ON DELETE CASCADE
      );
    `);
    await queryRunner.query(`CREATE INDEX "idx_ticket_replies_ticket_id" ON "ticket_replies" ("ticket_id");`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX "idx_ticket_replies_ticket_id";`);
    await queryRunner.query(`DROP TABLE "ticket_replies";`);
    await queryRunner.query(`DROP INDEX "idx_tickets_status";`);
    await queryRunner.query(`DROP INDEX "idx_tickets_user_id";`);
    await queryRunner.query(`DROP TABLE "tickets";`);
  }
}
