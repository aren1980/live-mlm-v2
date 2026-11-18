import { Column, Entity, PrimaryGeneratedColumn, Unique } from 'typeorm';

/** 奖金开关与规则参数（可选奖金默认关闭）。 */
@Entity('bonus_configs')
@Unique('uq_bonus_configs_code', ['code'])
export class BonusConfig {
  @PrimaryGeneratedColumn({ type: 'bigint' })
  id: number;

  /** 奖金编码：pairing / management。 */
  @Column({ type: 'varchar', length: 32 })
  code: string;

  /** 是否启用（对碰/管理奖金默认 false）。 */
  @Column({ type: 'boolean', default: false })
  enabled: boolean;

  /** 规则参数（如对碰比例、封顶值）。 */
  @Column({ type: 'jsonb', nullable: true })
  params: Record<string, unknown> | null;
}
