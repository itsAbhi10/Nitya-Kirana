import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsOptional, IsString, Length, Matches, Validate } from 'class-validator';
import {
  FSSAI_REGEX,
  IsFutureIndiaDateConstraint,
  PINCODE_REGEX,
  SHOP_ACT_REGEX,
} from '../../../../core/shop/licence.validator';

export class UpdateShopDto {
  @ApiPropertyOptional({ example: 'Gupta Super Kirana & Mart', minLength: 2, maxLength: 80 })
  @IsOptional()
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @Length(2, 80)
  shopName?: string;

  @ApiPropertyOptional({ example: '14 MG Road, Indiranagar' })
  @IsOptional()
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @Length(2, 255)
  addressLine?: string;

  @ApiPropertyOptional({ example: 'Bengaluru' })
  @IsOptional()
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @Length(2, 80)
  city?: string;

  @ApiPropertyOptional({ example: 'Karnataka' })
  @IsOptional()
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @Length(2, 80)
  state?: string;

  @ApiPropertyOptional({ example: '560038' })
  @IsOptional()
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @Matches(PINCODE_REGEX, { message: 'pincode must be exactly 6 digits' })
  pincode?: string;

  @ApiPropertyOptional({ example: 'KA/BLR/2026/12345' })
  @IsOptional()
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @Matches(SHOP_ACT_REGEX, {
    message: 'shopActLicenceNumber must be 5-30 characters (letters, digits, /, -, space)',
  })
  shopActLicenceNumber?: string;

  @ApiPropertyOptional({ example: '2029-12-31', nullable: true })
  @IsOptional()
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))
  @Validate(IsFutureIndiaDateConstraint)
  shopActExpiryDate?: string | null;

  @ApiPropertyOptional({ example: '11223344556677' })
  @IsOptional()
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @Matches(FSSAI_REGEX, { message: 'fssaiNumber must be exactly 14 digits' })
  fssaiNumber?: string;

  @ApiPropertyOptional({ example: '2029-06-30' })
  @IsOptional()
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))
  @Validate(IsFutureIndiaDateConstraint)
  fssaiExpiryDate?: string;
}
