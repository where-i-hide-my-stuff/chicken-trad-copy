import { Body, Controller, Get, HttpCode, Param, Patch, Post, Query, Req } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { CurrentUser, Public, Roles } from '../auth/auth.guard';
import { OrderId, OrderInput, OrderKey, OrdersPage, OrderStatusInput } from './order.dto';
import { OrdersService } from './orders.service';

type SignedIn = { user: CurrentUser };

@Controller('orders')
export class OrdersController {
  constructor(private orders: OrdersService) {}

  @Get()
  @Roles('ADMIN', 'STAFF')
  list(@Query() page: OrdersPage) {
    return this.orders.list(page);
  }

  // Where to send a transfer. Empty when the business does not accept transfers
  @Public()
  @Get('payment-info')
  paymentInfo() {
    return { transferInstructions: process.env.PAYMENT_TRANSFER_INSTRUCTIONS ?? '' };
  }

  @Get(':id')
  @Roles('ADMIN', 'STAFF')
  get(@Param() { id }: OrderId) {
    return this.orders.get(id);
  }

  // Customers have no account. The limit slows down invented orders
  @Public()
  @Post()
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  create(@Body() data: OrderInput) {
    return this.orders.create(data);
  }

  @Public()
  @Post('mine')
  @HttpCode(200)
  mine(@Body() { requestId }: OrderKey) {
    return this.orders.mine(requestId);
  }

  @Public()
  @Post('mine/cancel')
  @HttpCode(200)
  cancel(@Body() { requestId }: OrderKey) {
    return this.orders.cancelMine(requestId);
  }

  @Patch(':id')
  @Roles('ADMIN', 'STAFF')
  setStatus(@Req() { user }: SignedIn, @Param() { id }: OrderId, @Body() { status }: OrderStatusInput) {
    return this.orders.setStatus(user, id, status);
  }
}
