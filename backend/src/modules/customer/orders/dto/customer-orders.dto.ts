import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { OrderStatus, PaymentMethod } from '@prisma/client';
import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import { INDIAN_PINCODE_REGEX } from '../../browsing/dto/customer-browsing.dto';

export class AddCartItemDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  shopItemId!: string;

  @ApiProperty({ example: 1, minimum: 1, maximum: 99 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(99)
  quantity!: number;

  @ApiPropertyOptional({ default: false })
  @IsOptional()
  @IsBoolean()
  replaceCartIfDifferentShop?: boolean;
}

export class UpdateCartItemDto {
  @ApiProperty({ example: 2, minimum: 0, maximum: 99 })
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(99)
  quantity!: number;
}

export class PlaceOrderDto {
  @ApiProperty({ example: '42, 2nd Cross, Indiranagar' })
  @IsString()
  @MinLength(3)
  @MaxLength(255)
  deliveryAddressLine!: string;

  @ApiPropertyOptional({ example: 'Near Metro Station' })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  deliveryLandmark?: string;

  @ApiProperty({ example: 'Bengaluru' })
  @IsString()
  @MinLength(2)
  @MaxLength(80)
  deliveryCity!: string;

  @ApiProperty({ example: '560038' })
  @IsString()
  @Matches(INDIAN_PINCODE_REGEX, {
    message: 'deliveryPincode must be a valid 6-digit Indian pincode',
  })
  deliveryPincode!: string;

  @ApiPropertyOptional({ example: 'Please ring the bell once' })
  @IsOptional()
  @IsString()
  @MaxLength(250)
  deliveryNote?: string;

  @ApiProperty({ enum: PaymentMethod, default: PaymentMethod.COD })
  @IsEnum(PaymentMethod)
  paymentMethod!: PaymentMethod;
}

export class CustomerOrdersQueryDto {
  @ApiPropertyOptional({ enum: OrderStatus })
  @IsOptional()
  @IsEnum(OrderStatus)
  status?: OrderStatus;

  @ApiPropertyOptional({ default: 1, minimum: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number = 1;

  @ApiPropertyOptional({ default: 20, minimum: 1, maximum: 50 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(50)
  limit?: number = 20;
}

export class CancelOrderDto {
  @ApiPropertyOptional({ example: 'Ordered by mistake' })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  reason?: string;
}
