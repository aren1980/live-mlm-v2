import { DefaultNamingStrategy } from 'typeorm/naming-strategy/DefaultNamingStrategy';

/** 将 camelCase 字符串转换为 snake_case。 */
export function snakeCase(value: string): string {
  return value
    .replace(/\./g, '_')
    .replace(/([A-Z])/g, '_$1')
    .toLowerCase()
    .replace(/^_+/, '')
    .replace(/_+/g, '_');
}

/**
 * 全局 snake_case 命名策略。
 *
 * TypeORM 0.3.x 已移除内置 SnakeNamingStrategy，此处自定义实现：
 * 实体字段 camelCase → 数据库列/约束/索引统一 snake_case，
 * 表名与显式 @Column({ name }) 仍以装饰器指定值为准。
 */
export class SnakeNamingStrategy extends DefaultNamingStrategy {
  override tableName(targetName: string, userSpecifiedName: string | undefined): string {
    return userSpecifiedName ?? snakeCase(targetName);
  }

  override columnName(
    propertyName: string,
    customName: string,
    embeddedPrefixes: string[],
  ): string {
    if (customName) {
      return customName;
    }
    const prefix = embeddedPrefixes.map((p) => snakeCase(p)).join('_');
    return prefix ? `${prefix}_${snakeCase(propertyName)}` : snakeCase(propertyName);
  }

  override relationName(propertyName: string): string {
    return snakeCase(propertyName);
  }

  override joinColumnName(relationName: string, referencedColumnName: string): string {
    return snakeCase(`${relationName}_${referencedColumnName}`);
  }

  override joinTableName(
    firstTableName: string,
    secondTableName: string,
    firstPropertyName: string,
  ): string {
    return snakeCase(`${firstTableName}_${firstPropertyName}_${secondTableName}`);
  }

  override joinTableColumnName(
    tableName: string,
    propertyName: string,
    columnName?: string,
  ): string {
    return snakeCase(`${tableName}_${columnName ?? propertyName}`);
  }

  override joinTableInverseColumnName(
    tableName: string,
    propertyName: string,
    columnName?: string,
  ): string {
    return snakeCase(`${tableName}_${columnName ?? propertyName}`);
  }
}
