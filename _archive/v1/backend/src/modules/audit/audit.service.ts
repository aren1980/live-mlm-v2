import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { FindOptionsWhere, Repository } from 'typeorm';

import { AuditLog } from '../../entities/audit-log.entity';
import { AuditActionValue } from '../../common/constants/audit-action.constant';
import { QueryAuditLogDto } from './dto/query-audit-log.dto';

/** 对外安全的操作日志项（含管理员用户名，不含关联实体密码等敏感字段）。 */
export interface AuditLogItem {
  id: number;
  adminId: number;
  adminName: string | null;
  action: string;
  module: string;
  description: string;
  ip: string | null;
  createdAt: Date;
}

/** 操作日志分页结果。 */
export interface PaginatedAuditLogs {
  items: AuditLogItem[];
  total: number;
  page: number;
  pageSize: number;
}

/** 写日志入参。 */
export interface AuditLogInput {
  adminId: number;
  action: AuditActionValue;
  module: string;
  description?: string;
  ip?: string | null;
}

/**
 * 操作日志服务：供各业务模块注入，统一写 audit_logs；
 * 同时提供后台日志列表查询。
 */
@Injectable()
export class AuditService {
  private readonly logger = new Logger(AuditService.name);

  constructor(@InjectRepository(AuditLog) private readonly auditRepo: Repository<AuditLog>) {}

  /**
   * 写入一条操作日志（尽力而为）：日志失败不阻断主业务，
   * 仅记录告警，避免审计链路影响登录、提现审核等关键操作。
   */
  async log(input: AuditLogInput): Promise<AuditLog | null> {
    try {
      return await this.auditRepo.save(
        this.auditRepo.create({
          adminId: input.adminId,
          action: input.action,
          module: input.module,
          description: input.description ?? '',
          ip: input.ip ?? null,
        }),
      );
    } catch (error) {
      this.logger.warn(`审计日志写入失败：${(error as Error).message}`);
      return null;
    }
  }

  /** 操作日志列表：分页 + adminId/action/module 筛选。 */
  async list(query: QueryAuditLogDto): Promise<PaginatedAuditLogs> {
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 20;

    const where: FindOptionsWhere<AuditLog> = {};
    if (query.adminId) {
      where.adminId = query.adminId;
    }
    if (query.action) {
      where.action = query.action;
    }
    if (query.module) {
      where.module = query.module;
    }

    const [logs, total] = await this.auditRepo.findAndCount({
      where,
      relations: { admin: true },
      order: { id: 'DESC' },
      skip: (page - 1) * pageSize,
      take: pageSize,
    });

    return {
      items: logs.map((log) => this.toItem(log)),
      total,
      page,
      pageSize,
    };
  }

  private toItem(log: AuditLog): AuditLogItem {
    return {
      id: log.id,
      adminId: log.adminId,
      adminName: log.admin?.username ?? null,
      action: log.action,
      module: log.module,
      description: log.description,
      ip: log.ip,
      createdAt: log.createdAt,
    };
  }
}
