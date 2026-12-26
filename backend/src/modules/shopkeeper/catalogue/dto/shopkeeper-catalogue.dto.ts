import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { PackSizeUnit, ProductDietType } from '@prisma/client';
import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsEnum,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';
import {
  MAX_SHOP_ITEM_PRICE_PAISE,
  MIN_SHOP_ITEM_PRICE_PAISE,
} from '../../../../core/catalogue/catalogue-rules';

export class ShopkeeperCatalogueProductsQueryDto {
  @ApiPropertyOptional({ example: 'atta' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  search?: string;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  categoryId?: string;

  @ApiPropertyOptional({ type: Boolean })
  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    value === 'true' ? true : value === 'false' ? false : value,
  )
  @IsBoolean()
  notInMyShop?: boolean;

  @ApiPropertyOptional({ default: 1, minimum: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number = 1;

  @ApiPropertyOptional({ default: 20, minimum: 1, maximum: 100 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number = 20;
}

export class ShopItemsQueryDto {
  @ApiPropertyOptional({ example: 'atta' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  search?: string;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  categoryId?: string;

  @ApiPropertyOptional({ type: Boolean })
  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    value === 'true' ? true : value === 'false' ? false : value,
  )
  @IsBoolean()
  inStock?: boolean;

  @ApiPropertyOptional({ type: Boolean })
  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    value === 'true' ? true : value === 'false' ? false : value,
  )
  @IsBoolean()
  isListed?: boolean;

  @ApiPropertyOptional({ default: 1, minimum: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number = 1;

  @ApiPropertyOptional({ default: 20, minimum: 1, maximum: 100 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number = 20;
}

export class CreateShopItemDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  productId!: string;

  @ApiProperty({ example: 5500 })
  @Type(() => Number)
  @IsInt()
  @Min(MIN_SHOP_ITEM_PRICE_PAISE)
  @Max(MAX_SHOP_ITEM_PRICE_PAISE)
  pricePaise!: number;

  @ApiProperty({ example: 6000 })
  @Type(() => Number)
  @IsInt()
  @Min(MIN_SHOP_ITEM_PRICE_PAISE)
  @Max(MAX_SHOP_ITEM_PRICE_PAISE)
  mrpPaise!: number;

  @ApiPropertyOptional({ default: true })
  @IsOptional()
  @IsBoolean()
  inStock?: boolean;
}

export class BulkShopItemEntryDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  productId!: string;

  @ApiProperty({ example: 5500 })
  @Type(() => Number)
  @IsInt()
  @Min(MIN_SHOP_ITEM_PRICE_PAISE)
  @Max(MAX_SHOP_ITEM_PRICE_PAISE)
  pricePaise!: number;

  @ApiProperty({ example: 6000 })
  @Type(() => Number)
  @IsInt()
  @Min(MIN_SHOP_ITEM_PRICE_PAISE)
  @Max(MAX_SHOP_ITEM_PRICE_PAISE)
  mrpPaise!: number;
}

export class BulkCreateShopItemsDto {
  @ApiProperty({ type: [BulkShopItemEntryDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(100)
  @ValidateNested({ each: true })
  @Type(() => BulkShopItemEntryDto)
  items!: BulkShopItemEntryDto[];
}

export class UpdateShopItemDto {
  @ApiPropertyOptional({ example: 5400 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(MIN_SHOP_ITEM_PRICE_PAISE)
  @Max(MAX_SHOP_ITEM_PRICE_PAISE)
  pricePaise?: number;

  @ApiPropertyOptional({ example: 6000 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(MIN_SHOP_ITEM_PRICE_PAISE)
  @Max(MAX_SHOP_ITEM_PRICE_PAISE)
  mrpPaise?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  inStock?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  isListed?: boolean;
}

export class CreateCustomProductDto {
  @ApiProperty({ example: 'House Special Besan Ladoo' })
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  name!: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  categoryId!: string;

  @ApiPropertyOptional({ example: 'Gupta Homemade' })
  @IsOptional()
  @IsString()
  @MaxLength(80)
  brand?: string;

  @ApiPropertyOptional({ example: 'Freshly made pure ghee besan ladoo' })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  description?: string;

  @ApiProperty({ example: 500 })
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 3 })
  @Min(0.001)
  packSizeValue!: number;

  @ApiProperty({ enum: PackSizeUnit, example: PackSizeUnit.G })
  @IsEnum(PackSizeUnit)
  packSizeUnit!: PackSizeUnit;

  @ApiPropertyOptional({ enum: ProductDietType, default: ProductDietType.UNSPECIFIED })
  @IsOptional()
  @IsEnum(ProductDietType)
  dietType?: ProductDietType;

  @ApiPropertyOptional({ example: '8901234567890' })
  @IsOptional()
  @IsString()
  @Matches(/^\d{8,14}$/)
  barcode?: string;
}

export class UpdateCustomProductDto {
  @ApiPropertyOptional({ example: 'House Special Besan Ladoo (Updated)' })
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  name?: string;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  categoryId?: string;

  @ApiPropertyOptional({ nullable: true, type: String })
  @IsOptional()
  @IsString()
  @MaxLength(80)
  brand?: string | null;

  @ApiPropertyOptional({ nullable: true, type: String })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  description?: string | null;

  @ApiPropertyOptional({ example: 500 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 3 })
  @Min(0.001)
  packSizeValue?: number;

  @ApiPropertyOptional({ enum: PackSizeUnit })
  @IsOptional()
  @IsEnum(PackSizeUnit)
  packSizeUnit?: PackSizeUnit;

  @ApiPropertyOptional({ enum: ProductDietType })
  @IsOptional()
  @IsEnum(ProductDietType)
  dietType?: ProductDietType;

  @ApiPropertyOptional({ nullable: true, type: String })
  @IsOptional()
  @IsString()
  @Matches(/^\d{8,14}$/)
  barcode?: string | null;
}
