import { Column, Entity, PrimaryGeneratedColumn, Unique } from 'typeorm';

import { rateTransformer } from '../common/database/decimal.transformer';
import { Level } from '../common/enums';

/** 职级佣金比例配置（V1~V5 各一条）。 */
@Entity('commission_configs')
@Unique('uq_commission_configs_level', ['level'])
export class CommissionConfig {
  @PrimaryGeneratedColumn({ type: 'bigint' })
  id: number;

  /** 职级 V1~V5（唯一）。 */
  @Column({ type: 'varchar', length: 8 })
  level: Level;

  /** 职级名称。 */
  @Column({ type: 'varchar', length: 32 })
  name: string;

  /** 一级佣金比例（如 0.1000 表示 10%）。 */
  @Column({
    name: 'direct_rate',
    type: 'numeric',
    precision: 5,
    scale: 4,
    default: '0.0000',
    transformer: rateTransformer,
  })
  directRate: string;

  /** 二级佣金比例。 */
  @Column({
    name: 'indirect_rate',
    type: 'numeric',
    precision: 5,
    scale: 4,
    default: '0.0000',
    transformer: rateTransformer,
  })
  indirectRate: string;

  /** 晋升所需累计 PV。 */
  @Column({ name: 'pv_requirement', type: 'int', default: 0 })
  pvRequirement: number;

  /** 是否启用。 */
  @Column({ type: 'boolean', default: true })
  enabled: boolean;
}
