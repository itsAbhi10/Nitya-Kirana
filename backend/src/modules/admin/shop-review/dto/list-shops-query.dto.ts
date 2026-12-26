import { ApiPropertyOptional } from '@nestjs/swagger';
import { ShopStatus } from '@prisma/client';
import { Transform, Type } from 'class-transformer';
import { IsEnum, IsInt, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';

export class ListShopsQueryDto {
  @ApiPropertyOptional({ enum: ShopStatus, default: ShopStatus.PENDING_REVIEW })
  @IsOptional()
  @IsEnum(ShopStatus)
  status: ShopStatus = ShopStatus.PENDING_REVIEW;

  @ApiPropertyOptional({ description: 'Search by shop name, owner phone, or FSSAI number' })
  @IsOptional()
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @MaxLength(80)
  search?: string;

  @ApiPropertyOptional({ default: 1, minimum: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page = 1;

  @ApiPropertyOptional({ default: 20, minimum: 1, maximum: 50 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(50)
  limit = 20;
}
