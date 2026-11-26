import { Controller, Get, Query, Res } from '@nestjs/common';
import type { Response } from 'express';

import { Roles } from '../../common/decorators/roles.decorator';
import { UserRole } from '../../common/enums';
import { withBom } from '../../common/utils/csv.util';
import { ReportsService } from './reports.service';
import {
  QueryCommissionReportDto,
  QueryOrderReportDto,
  QueryPerformanceReportDto,
} from './dto/query-reports.dto';

/** 报表中心路由（全局前缀 /api 下），仅 admin 可访问。 */
@Controller('admin/reports')
@Roles(UserRole.ADMIN)
export class ReportsController {
  constructor(private readonly reportsService: ReportsService) {}

  @Get('orders')
  orderReport(@Query() query: QueryOrderReportDto) {
    return this.reportsService.orderReport(query);
  }

  @Get('orders/export')
  async exportOrders(@Query() query: QueryOrderReportDto, @Res() res: Response): Promise<void> {
    this.sendCsv(res, 'orders.csv', await this.reportsService.orderReportCsv(query));
  }

  @Get('commissions')
  commissionReport(@Query() query: QueryCommissionReportDto) {
    return this.reportsService.commissionReport(query);
  }

  @Get('commissions/export')
  async exportCommissions(
    @Query() query: QueryCommissionReportDto,
    @Res() res: Response,
  ): Promise<void> {
    this.sendCsv(res, 'commissions.csv', await this.reportsService.commissionReportCsv(query));
  }

  @Get('performance')
  performanceReport(@Query() query: QueryPerformanceReportDto) {
    return this.reportsService.performanceReport(query);
  }

  @Get('performance/export')
  async exportPerformance(
    @Query() query: QueryPerformanceReportDto,
    @Res() res: Response,
  ): Promise<void> {
    this.sendCsv(res, 'performance.csv', await this.reportsService.performanceReportCsv(query));
  }

  /** 输出带 BOM 的 CSV 附件。 */
  private sendCsv(res: Response, filename: string, csv: string): void {
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.send(withBom(csv));
  }
}
