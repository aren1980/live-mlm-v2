import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * 商品管理增强：为 products 表新增封面图/多图/描述/排序/佣金开关/限购字段。
 * 与 src/entities/product.entity.ts 中新增字段严格对齐（snake_case 列名 + 类型 + 默认值）。
 */
export class AddProductFields1730000000002 implements MigrationInterface {
  name = 'AddProductFields1730000000002';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "products" ADD COLUMN "cover_image" varchar(500);`);
    await queryRunner.query(`ALTER TABLE "products" ADD COLUMN "images" jsonb DEFAULT '[]'::jsonb;`);
    await queryRunner.query(`ALTER TABLE "products" ADD COLUMN "description" text;`);
    await queryRunner.query(`ALTER TABLE "products" ADD COLUMN "sort" integer NOT NULL DEFAULT 0;`);
    await queryRunner.query(
      `ALTER TABLE "products" ADD COLUMN "is_commission_enabled" boolean NOT NULL DEFAULT true;`,
    );
    await queryRunner.query(`ALTER TABLE "products" ADD COLUMN "purchase_limit" integer NOT NULL DEFAULT 0;`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "products" DROP COLUMN "purchase_limit";`);
    await queryRunner.query(`ALTER TABLE "products" DROP COLUMN "is_commission_enabled";`);
    await queryRunner.query(`ALTER TABLE "products" DROP COLUMN "sort";`);
    await queryRunner.query(`ALTER TABLE "products" DROP COLUMN "description";`);
    await queryRunner.query(`ALTER TABLE "products" DROP COLUMN "images";`);
    await queryRunner.query(`ALTER TABLE "products" DROP COLUMN "cover_image";`);
  }
}
