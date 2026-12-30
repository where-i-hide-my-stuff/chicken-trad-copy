import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Branch, Currency, Fulfilment, OrderStatus, PaymentMethod } from '@prisma/client';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  ArrayUnique,
  IsIn,
  IsInt,
  IsOptional,
  IsUUID,
  Matches,
  Max,
  Min,
  ValidateIf,
  ValidateNested,
} from 'class-validator';
import { Page } from '../common/page';
import { Text } from '../common/text';

export class OrdersPage extends Page {
  // Only orders that still need work
  @IsOptional()
  @IsIn(['open'])
  @ApiPropertyOptional({ enum: ['open'] })
  show?: 'open';
}

export class OrderLineInput {
  @IsInt()
  @Min(1)
  @Max(2147483647)
  @ApiProperty()
  itemId: number;

  @IsInt()
  @Min(1)
  @Max(1000)
  @ApiProperty()
  quantity: number;
}

// Only item ids and quantities: prices and the owner always come from the server
export class OrderInput {
  @ArrayMinSize(1)
  @ArrayMaxSize(50)
  @ArrayUnique((line: OrderLineInput) => line?.itemId)
  @ValidateNested({ each: true })
  @Type(() => OrderLineInput)
  @ApiProperty({ type: [OrderLineInput] })
  lines: OrderLineInput[];

  // A new random id for each order. Sending the same one again returns the first order
  @IsUUID()
  @ApiProperty()
  requestId: string;

  @IsIn(Object.values(PaymentMethod))
  @ApiProperty({ enum: PaymentMethod })
  paymentMethod: PaymentMethod;

  // Number of the OMT, Whish or bank transfer, if already sent
  @IsOptional()
  @Text(0, 100)
  @ApiPropertyOptional()
  paymentReference?: string;

  @Text(1, 100)
  @ApiProperty()
  customerName: string;

  @Text(1, 30)
  @Matches(/^\+?[0-9][0-9 ()-]{5,19}$/, { message: 'Enter a valid phone number' })
  @ApiProperty()
  phone: string;

  @IsIn(Object.values(Fulfilment))
  @ApiProperty({ enum: Fulfilment })
  fulfilment: Fulfilment;

  // Only for a delivery. The service refuses them for a pickup
  @ValidateIf((order: OrderInput) => order.fulfilment !== 'PICKUP' || order.address !== undefined)
  @Text(1, 300)
  @ApiPropertyOptional()
  address?: string;

  @ValidateIf((order: OrderInput) => order.fulfilment !== 'PICKUP' || order.areaId !== undefined)
  @IsInt()
  @Min(1)
  @Max(2147483647)
  @ApiPropertyOptional()
  areaId?: number;

  // Only for a pickup
  @ValidateIf((order: OrderInput) => order.fulfilment === 'PICKUP' || order.branch !== undefined)
  @IsIn(Object.values(Branch))
  @ApiPropertyOptional({ enum: Branch })
  branch?: Branch;

  @IsIn(Object.values(Currency))
  @ApiProperty({ enum: Currency })
  currency: Currency;

  // The total the customer saw. The server never uses it as the price: it only refuses the order
  // when the real total is different, so nobody pays more than they agreed to
  @IsInt()
  @Min(0)
  @Max(Number.MAX_SAFE_INTEGER)
  @ApiProperty()
  expectedTotalCents: number;

  @IsOptional()
  @Text(0, 500)
  @ApiPropertyOptional()
  note?: string;
}

// The random id that the customer's browser made for the order. In the body, so it stays out of addresses and logs
export class OrderKey {
  @IsUUID()
  @ApiProperty()
  requestId: string;
}

export class OrderStatusInput {
  @IsIn([OrderStatus.PAID, OrderStatus.DELIVERED, OrderStatus.CANCELLED])
  @ApiProperty({ enum: [OrderStatus.PAID, OrderStatus.DELIVERED, OrderStatus.CANCELLED] })
  status: OrderStatus;
}

export class OrderId {
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(2147483647)
  @ApiProperty()
  id: number;
}
