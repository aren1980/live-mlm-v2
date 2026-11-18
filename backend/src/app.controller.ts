import { Controller, Get } from '@nestjs/common';
import { AppService } from './app.service';
import { Public } from './common/decorators/public.decorator';

@Controller()
export class AppController {
  constructor(private readonly appService: AppService) {}

  /**
   * 健康检查（无需鉴权）。
   * 经全局 TransformInterceptor 包装后返回 { code: 0, data: { status: 'ok' }, message: 'ok' }。
   */
  @Public()
  @Get('health')
  health(): { status: string } {
    return this.appService.getHealth();
  }
}
