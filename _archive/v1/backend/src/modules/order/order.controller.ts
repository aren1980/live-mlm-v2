import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Post,
  Query,
} from '@nestjs/common';

import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { JwtPayload } from '../../common/types/jwt-payload.interface';
import { OrderService } from './order.service';
import { CreateOrderDto } from './dto/create-order.dto';
import { QueryOrderDto } from './dto/query-order.dto';

/** 订单路由（全局前缀 /api 下）。 */
@Controller('orders')
export class OrderController {
  constructor(private readonly orderService: OrderService) {}

  @Post()
  create(@CurrentUser('sub') userId: number, @Body() dto: CreateOrderDto) {
    return this.orderService.create(userId, dto);
  }

  @Get()
  list(@CurrentUser() user: JwtPayload, @Query() query: QueryOrderDto) {
    return this.orderService.list(user.sub, user.role, query);
  }

  @Get(':id')
  findOne(@CurrentUser() user: JwtPayload, @Param('id', ParseIntPipe) id: number) {
    return this.orderService.findOne(id, user.sub, user.role);
  }

  @Post(':id/pay')
  pay(@CurrentUser('sub') userId: number, @Param('id', ParseIntPipe) id: number) {
    return this.orderService.pay(id, userId);
  }

  @Post(':id/complete')
  complete(@CurrentUser('sub') userId: number, @Param('id', ParseIntPipe) id: number) {
    return this.orderService.complete(id, userId);
  }

  @Post(':id/cancel')
  cancel(@CurrentUser('sub') userId: number, @Param('id', ParseIntPipe) id: number) {
    return this.orderService.cancel(id, userId);
  }
}
