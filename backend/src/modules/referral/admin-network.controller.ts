import { Controller, Get, Query } from '@nestjs/common';

import { Roles } from '../../common/decorators/roles.decorator';
import { UserRole } from '../../common/enums';
import { ReferralService } from './referral.service';
import {
  AdminNetworkMembersQueryDto,
  AdminNetworkSearchQueryDto,
  AdminNetworkTreeQueryDto,
} from './dto/admin-network.dto';

/** 网络管理路由（全局前缀 /api 下），仅 admin 可访问。 */
@Controller('admin/network')
@Roles(UserRole.ADMIN)
export class AdminNetworkController {
  constructor(private readonly referralService: ReferralService) {}

  @Get('tree')
  tree(@Query() query: AdminNetworkTreeQueryDto) {
    return this.referralService.getNetworkTree(query.root, query.maxDepth ?? 3);
  }

  @Get('members')
  members(@Query() query: AdminNetworkMembersQueryDto) {
    return this.referralService.getNetworkMembers(query);
  }

  @Get('search')
  search(@Query() query: AdminNetworkSearchQueryDto) {
    return this.referralService.searchNetworkMembers(query.keyword ?? '');
  }

  @Get('stats')
  stats() {
    return this.referralService.getNetworkStats();
  }
}
