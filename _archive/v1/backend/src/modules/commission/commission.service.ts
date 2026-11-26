import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { FindOptionsWhere, Repository } from 'typeorm';

import { Commission } from '../../entities/commission.entity';
import { UserRole } from '../../common/enums';
import { QueryCommissionDto } from './dto/query-commission.dto';

/** 佣金明细分页结果。 */
export interface PaginatedCommissions {
  items: Commission[];
  total: number;
  page: number;
  pageSize: number;
}

/**
 * 佣金查询服务：会员仅能查看本人（beneficiaryId）的佣金明细，
 * admin 可查看全部，支持按状态筛选与分页。
 */
@Injectable()
export class CommissionService {
  constructor(
    @InjectRepository(Commission) private readonly commissionRepo: Repository<Commission>,
  ) {}

  /** 佣金列表（会员仅本人，admin 全部）。 */
  async list(userId: number, role: string, query: QueryCommissionDto): Promise<PaginatedCommissions> {
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 20;

    const where: FindOptionsWhere<Commission> = {};
    if (role !== UserRole.ADMIN) {
      where.beneficiaryId = userId;
    }
    if (query.status) {
      where.status = query.status;
    }

    const [items, total] = await this.commissionRepo.findAndCount({
      where,
      order: { id: 'DESC' },
      skip: (page - 1) * pageSize,
      take: pageSize,
    });
    return { items, total, page, pageSize };
  }
}
