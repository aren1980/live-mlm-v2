import { Controller, Get, Query } from '@nestjs/common';

import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { JwtPayload } from '../../common/types/jwt-payload.interface';
import { CommissionService } from './commission.service';
import { QueryCommissionDto } from './dto/query-commission.dto';

/** 佣金明细路由（全局前缀 /api 下）。会员查本人，admin 查全部。 */
@Controller('commissions')
export class CommissionController {
  constructor(private readonly commissionService: CommissionService) {}

  @Get()
  list(@CurrentUser() user: JwtPayload, @Query() query: QueryCommissionDto) {
    return this.commissionService.list(user.sub, user.role, query);
  }
}
