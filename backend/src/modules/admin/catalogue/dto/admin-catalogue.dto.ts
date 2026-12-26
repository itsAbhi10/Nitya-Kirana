import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { PackSizeUnit, ProductDietType, ProductSource, ProductStatus } from '@prisma/client';
import { Transform, Type } from 'class-transformer';
import {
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
} from 'class-validator';

export class CreateCategoryDto {
  @ApiProperty({ example: 'Atta, Rice & Grains' })
  @IsString()
  @MinLength(2)
  @MaxLength(80)
  name!: string;

  @ApiPropertyOptional({ example: 'Staple flours, rice varieties, and grains' })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  description?: string;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  parentId?: string;

  @ApiPropertyOptional({ example: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  sortOrder?: number;

  @ApiPropertyOptional({ example: 'CAT03' })
  @IsOptional()
  @IsString()
  @Matches(/^[A-Z0-9_-]{3,20}$/)
  code?: string;
}

export class UpdateCategoryDto {
  @ApiPropertyOptional({ example: 'Atta & Flours' })
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(80)
  name?: string;

  @ApiPropertyOptional({ nullable: true, type: String })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  description?: string | null;

  @ApiPropertyOptional({ example: 2 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  sortOrder?: number;

  @ApiPropertyOptional({ example: true })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

export class AdminProductsQueryDto {
  @ApiPropertyOptional({ example: 'atta' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  search?: string;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  categoryId?: string;

  @ApiPropertyOptional({ enum: ProductStatus })
  @IsOptional()
  @IsEnum(ProductStatus)
  status?: ProductStatus;

  @ApiPropertyOptional({ enum: ProductSource })
  @IsOptional()
  @IsEnum(ProductSource)
  source?: ProductSource;

  @ApiPropertyOptional({ type: Boolean })
  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    value === 'true' ? true : value === 'false' ? false : value,
  )
  @IsBoolean()
  taxVerified?: boolean;

  @ApiPropertyOptional({ enum: ProductDietType })
  @IsOptional()
  @IsEnum(ProductDietType)
  dietType?: ProductDietType;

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

export class CreateMasterProductDto {
  @ApiPropertyOptional({ example: 'GROC999' })
  @IsOptional()
  @IsString()
  @Matches(/^[A-Z0-9_-]{3,20}$/)
  code?: string;

  @ApiProperty({ example: 'Aashirvaad Shudh Chakki Atta' })
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  name!: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  categoryId!: string;

  @ApiPropertyOptional({ example: 'Aashirvaad' })
  @IsOptional()
  @IsString()
  @MaxLength(80)
  brand?: string;

  @ApiPropertyOptional({ example: '100% whole wheat flour' })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  description?: string;

  @ApiProperty({ example: 5 })
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 3 })
  @Min(0.001)
  packSizeValue!: number;

  @ApiProperty({ enum: PackSizeUnit, example: PackSizeUnit.KG })
  @IsEnum(PackSizeUnit)
  packSizeUnit!: PackSizeUnit;

  @ApiPropertyOptional({ enum: ProductDietType, default: ProductDietType.UNSPECIFIED })
  @IsOptional()
  @IsEnum(ProductDietType)
  dietType?: ProductDietType;

  @ApiPropertyOptional({ default: false })
  @IsOptional()
  @IsBoolean()
  soldLooseCandidate?: boolean;

  @ApiPropertyOptional({ example: 28000 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  referenceMrpPaise?: number;

  @ApiPropertyOptional({ example: '8901725123456' })
  @IsOptional()
  @IsString()
  @Matches(/^\d{8,14}$/)
  barcode?: string;

  @ApiPropertyOptional({ example: '11010000' })
  @IsOptional()
  @IsString()
  @Matches(/^(\d{4}|\d{6}|\d{8})$/)
  hsnCode?: string;

  @ApiPropertyOptional({ example: 5 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(40)
  gstRatePercent?: number;
}

export class UpdateMasterProductDto {
  @ApiPropertyOptional({ example: 'Aashirvaad Select Atta' })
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

  @ApiPropertyOptional({ example: 5 })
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

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  soldLooseCandidate?: boolean;

  @ApiPropertyOptional({ nullable: true, type: Number })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  referenceMrpPaise?: number | null;

  @ApiPropertyOptional({ nullable: true, type: String })
  @IsOptional()
  @IsString()
  @Matches(/^\d{8,14}$/)
  barcode?: string | null;

  @ApiPropertyOptional({ nullable: true, type: String })
  @IsOptional()
  @IsString()
  @Matches(/^(\d{4}|\d{6}|\d{8})$/)
  hsnCode?: string | null;

  @ApiPropertyOptional({ nullable: true, type: Number })
  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(40)
  gstRatePercent?: number | null;
}

export class AdminCustomProductsQueryDto {
  @ApiPropertyOptional({ enum: ProductStatus })
  @IsOptional()
  @IsEnum(ProductStatus)
  status?: ProductStatus;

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

export class CsvImportQueryDto {
  @ApiPropertyOptional({ default: true })
  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    value === 'false' ? false : value === 'true' ? true : value,
  )
  @IsBoolean()
  dryRun?: boolean = true;
}
