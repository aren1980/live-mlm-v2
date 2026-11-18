import { Module, ValidationPipe } from '@nestjs/common';
import { APP_FILTER, APP_GUARD, APP_INTERCEPTOR, APP_PIPE } from '@nestjs/core';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { BullModule } from '@nestjs/bullmq';
import { PassportModule } from '@nestjs/passport';
import { JwtModule } from '@nestjs/jwt';

import { AppController } from './app.controller';
import { AppService } from './app.service';

import { appConfig, databaseConfig, redisConfig, jwtConfig } from './config';
import { getTypeOrmModuleOptions } from './config/database.config';

import { TransformInterceptor } from './common/interceptors/transform.interceptor';
import { HttpExceptionFilter } from './common/filters/http-exception.filter';
import { JwtAuthGuard } from './common/guards/jwt-auth.guard';
import { RolesGuard } from './common/guards/roles.guard';
import { JwtStrategy } from './common/strategies/jwt.strategy';
import { AuthModule } from './modules/auth/auth.module';
import { ProductModule } from './modules/product/product.module';
import { OrderModule } from './modules/order/order.module';
import { ReferralModule } from './modules/referral/referral.module';
import { CommissionModule } from './modules/commission/commission.module';
import { LevelModule } from './modules/level/level.module';
import { SettlementModule } from './modules/settlement/settlement.module';
import { WithdrawalModule } from './modules/withdrawal/withdrawal.module';
import { WalletModule } from './modules/wallet/wallet.module';
import { RiskModule } from './modules/risk/risk.module';
import { AdminModule } from './modules/admin/admin.module';
import { ReportsModule } from './modules/reports/reports.module';
import { SystemConfigModule } from './modules/config/config.module';
import { UploadModule } from './modules/upload/upload.module';
import { MessageModule } from './modules/message/message.module';
import { TicketModule } from './modules/ticket/ticket.module';

/**
 * 全局模块装配：
 * - ConfigModule：加载 .env 与各配置命名空间（app/database/redis/jwt）
 * - TypeOrmModule：数据库连接（T01 仅建连，T02 起通过 forFeature 挂载实体）
 * - BullModule：BullMQ 连接（T01 仅注册连接，T04 起 registerQueue('settlement')）
 * - Passport/JwtModule：JWT 认证骨架（T03 在 AuthModule 落地签发与登录）
 * - 全局横切：统一响应拦截器、异常过滤器、JWT 守卫、DTO 校验管道
 */
@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      load: [appConfig, databaseConfig, redisConfig, jwtConfig],
    }),
    TypeOrmModule.forRootAsync({
      useFactory: () => getTypeOrmModuleOptions(),
    }),
    BullModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => ({
        connection: {
          host: configService.get<string>('redis.host', 'localhost'),
          port: configService.get<number>('redis.port', 6379),
          password: configService.get<string>('redis.password') || undefined,
          db: configService.get<number>('redis.db', 0),
          // BullMQ 要求 maxRetriesPerRequest 为 null，避免 ioredis 默认重试吞掉任务
          maxRetriesPerRequest: null,
        },
      }),
    }),
    PassportModule.register({ defaultStrategy: 'jwt' }),
    JwtModule.registerAsync({
      global: true,
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => ({
        secret: configService.get<string>('jwt.secret', 'change-me-in-production'),
        signOptions: {
          expiresIn: configService.get<string>('jwt.expiresIn', '7d'),
        },
      }),
    }),
    AuthModule,
    ProductModule,
    OrderModule,
    ReferralModule,
    CommissionModule,
    LevelModule,
    SettlementModule,
    WithdrawalModule,
    WalletModule,
    RiskModule,
    AdminModule,
    ReportsModule,
    SystemConfigModule,
    UploadModule,
    MessageModule,
    TicketModule,
  ],
  controllers: [AppController],
  providers: [
    AppService,
    JwtStrategy,
    // 统一响应包装：{ code, data, message }
    { provide: APP_INTERCEPTOR, useClass: TransformInterceptor },
    // 统一异常兜底：HttpException / 未知异常 → { code, data: null, message }
    { provide: APP_FILTER, useClass: HttpExceptionFilter },
    // 全局 JWT 守卫：默认受保护，@Public() 装饰器放行
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    // 角色守卫：读取 @Roles() 元数据，需在 JWT 守卫之后执行
    { provide: APP_GUARD, useClass: RolesGuard },
    // 全局 DTO 校验：whitelist + transform，供 T03+ 的 class-validator DTO 使用
    {
      provide: APP_PIPE,
      useValue: new ValidationPipe({
        whitelist: true,
        transform: true,
        forbidNonWhitelisted: false,
      }),
    },
  ],
})
export class AppModule {}
