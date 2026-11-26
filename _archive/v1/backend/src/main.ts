import 'reflect-metadata';
import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { ConfigService } from '@nestjs/config';
import { NestExpressApplication } from '@nestjs/platform-express';
import { join } from 'path';
import { AppModule } from './app.module';

/**
 * 应用入口。
 * 全局前缀、CORS 均来自 .env（app 配置命名空间），
 * 统一响应/异常/守卫/校验管道通过 APP_* 提供者注册在 AppModule 中。
 * 图片上传产物经 /uploads 静态映射到本地 uploads 目录。
 */
async function bootstrap(): Promise<void> {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  const configService = app.get(ConfigService);

  const globalPrefix = configService.get<string>('app.globalPrefix', 'api');
  const corsOrigin = configService.get<string[]>('app.corsOrigin', ['http://localhost:5173']);
  const port = configService.get<number>('app.port', 3000);

  app.setGlobalPrefix(globalPrefix);
  app.enableCors({
    origin: corsOrigin,
    credentials: true,
  });

  // 静态资源：POST /api/upload/image 返回 /uploads/xxx.jpg，此处映射到本地 uploads 目录。
  app.useStaticAssets(join(process.cwd(), 'uploads'), { prefix: '/uploads/' });

  await app.listen(port);

  const logger = new Logger('Bootstrap');
  logger.log(`🚀 MLM 后端已启动: http://localhost:${port}/${globalPrefix}`);
  logger.log(`   健康检查: http://localhost:${port}/${globalPrefix}/health`);
}

void bootstrap();
