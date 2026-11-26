import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * 会员管理（阶段 A）为 users 表新增管理员备注列 remark。
 * 与 src/entities/user.entity.ts 的 remark 字段对齐。
 */
export class AddUserRemark1730000000001 implements MigrationInterface {
  name = 'AddUserRemark1730000000001';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "users" ADD COLUMN "remark" varchar(500);`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "users" DROP COLUMN "remark";`);
  }
}
