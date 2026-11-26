import { HttpStatus, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, FindOptionsWhere, ILike, Repository } from 'typeorm';
import * as bcrypt from 'bcrypt';

import { User } from '../../entities/user.entity';
import { Wallet } from '../../entities/wallet.entity';
import { Level, UserRole, UserStatus } from '../../common/enums';import { BizException } from '../../common/exceptions/business.exception';
import { ErrorCode } from '../../common/constants/error-code.constant';
import { AuditAction, AuditModuleCode } from '../../common/constants/audit-action.constant';
import { generateReferralCode } from '../../common/utils/random.util';
import { AuditService } from '../audit/audit.service';
import { QueryAdminDto } from './dto/query-admin.dto';
import { CreateAdminDto } from './dto/create-admin.dto';
import { UpdateAdminStatusDto } from './dto/update-admin-status.dto';
import { ResetPasswordDto } from './dto/reset-password.dto';

/** 对外安全的管理员账号信息（不含密码哈希）。 */
export interface AdminAccountItem {
  id: number;
  username: string;
  phone: string | null;
  email: string | null;
  referralCode: string;
  status: UserStatus;
  createdAt: Date;
  updatedAt: Date;
}

/** 管理员分页结果。 */
export interface PaginatedAdmins {
  items: AdminAccountItem[];
  total: number;
  page: number;
  pageSize: number;
}

/**
 * 权限管理服务：管理员账号的增删改查（复用 users 表 role=admin）
 * 以及关键操作日志埋点（创建/禁用/启用/重置密码）。
 */
@Injectable()
export class AdminPermissionService {
  constructor(
    private readonly dataSource: DataSource,
    @InjectRepository(User) private readonly userRepo: Repository<User>,
    private readonly auditService: AuditService,
  ) {}

  /** 管理员列表：分页 + 用户名/手机号模糊搜索 + 状态筛选（固定 role=admin）。 */
  async list(query: QueryAdminDto): Promise<PaginatedAdmins> {
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 20;

    const base: FindOptionsWhere<User> = { role: UserRole.ADMIN };
    if (query.status) {
      base.status = query.status;
    }

    const where: FindOptionsWhere<User>[] = [];
    if (query.keyword && query.keyword.trim()) {
      const pattern = `%${query.keyword.trim()}%`;
      where.push({ ...base, username: ILike(pattern) });
      where.push({ ...base, phone: ILike(pattern) });
    } else {
      where.push(base);
    }

    const [users, total] = await this.userRepo.findAndCount({
      where,
      order: { id: 'DESC' },
      skip: (page - 1) * pageSize,
      take: pageSize,
    });

    return { items: users.map((u) => this.toItem(u)), total, page, pageSize };
  }

  /** 创建管理员账号：校验唯一性 → 生成唯一邀请码 → 事务内创建用户 + 钱包。 */
  async create(dto: CreateAdminDto, operatorId: number): Promise<AdminAccountItem> {
    const conflict = await this.userRepo.findOne({
      where: [{ username: dto.username }, ...(dto.phone ? [{ phone: dto.phone }] : [])],
    });
    if (conflict) {
      throw new BizException('用户名或手机号已存在', ErrorCode.USER_EXISTS);
    }

    const passwordHash = await bcrypt.hash(dto.password, 10);
    const referralCode = await this.generateUniqueReferralCode();

    const user = await this.dataSource.transaction(async (manager) => {
      const txUserRepo = manager.getRepository(User);
      const txWalletRepo = manager.getRepository(Wallet);

      const created = await txUserRepo.save(
        txUserRepo.create({
          username: dto.username,
          phone: dto.phone ?? null,
          email: null,
          passwordHash,
          role: UserRole.ADMIN,
          referralCode,
          referrerId: null,
          level: Level.V1,
          pvTotal: 0,
          status: UserStatus.ACTIVE,
        }),
      );

      await txWalletRepo.save(
        txWalletRepo.create({
          userId: created.id,
          balance: '0.00',
          frozenBalance: '0.00',
          totalEarned: '0.00',
          totalWithdrawn: '0.00',
        }),
      );

      return created;
    });

    await this.auditService.log({
      adminId: operatorId,
      action: AuditAction.ADMIN_CREATE,
      module: AuditModuleCode.ADMIN,
      description: `创建管理员账号：${user.username}`,
    });

    return this.toItem(user);
  }

  /** 启用/禁用管理员：不能禁用自己。 */
  async updateStatus(id: number, dto: UpdateAdminStatusDto, operatorId: number): Promise<AdminAccountItem> {
    if (id === operatorId) {
      throw new BizException('不能禁用或启用自己', ErrorCode.FORBIDDEN, HttpStatus.FORBIDDEN);
    }

    const admin = await this.getAdmin(id);
    if (admin.status === dto.status) {
      return this.toItem(admin);
    }

    admin.status = dto.status;
    const saved = await this.userRepo.save(admin);

    await this.auditService.log({
      adminId: operatorId,
      action: dto.status === UserStatus.ACTIVE ? AuditAction.ADMIN_ENABLE : AuditAction.ADMIN_DISABLE,
      module: AuditModuleCode.ADMIN,
      description: `${dto.status === UserStatus.ACTIVE ? '启用' : '禁用'}管理员账号：${admin.username}`,
    });

    return this.toItem(saved);
  }

  /** 重置管理员密码。 */
  async resetPassword(id: number, dto: ResetPasswordDto, operatorId: number): Promise<AdminAccountItem> {
    const admin = await this.getAdmin(id);
    admin.passwordHash = await bcrypt.hash(dto.password, 10);
    const saved = await this.userRepo.save(admin);

    await this.auditService.log({
      adminId: operatorId,
      action: AuditAction.ADMIN_RESET_PASSWORD,
      module: AuditModuleCode.ADMIN,
      description: `重置管理员密码：${admin.username}`,
    });

    return this.toItem(saved);
  }

  /** 读取指定管理员账号（非 admin 一律按不存在处理）。 */
  private async getAdmin(id: number): Promise<User> {
    const admin = await this.userRepo.findOne({ where: { id, role: UserRole.ADMIN } });
    if (!admin) {
      throw new BizException('管理员不存在', ErrorCode.USER_NOT_FOUND, HttpStatus.NOT_FOUND);
    }
    return admin;
  }

  /** 生成唯一邀请码（冲突重试）。 */
  private async generateUniqueReferralCode(): Promise<string> {
    for (let i = 0; i < 10; i += 1) {
      const code = generateReferralCode();
      const exists = await this.userRepo.findOne({ where: { referralCode: code } });
      if (!exists) {
        return code;
      }
    }
    throw new BizException('邀请码生成失败，请重试', ErrorCode.SERVER_ERROR, HttpStatus.INTERNAL_SERVER_ERROR);
  }

  private toItem(user: User): AdminAccountItem {
    return {
      id: user.id,
      username: user.username,
      phone: user.phone,
      email: user.email,
      referralCode: user.referralCode,
      status: user.status,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
    };
  }
}
