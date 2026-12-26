import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  Allow,
  IsEmail,
  IsOptional,
  IsString,
  Length,
  Matches,
  MaxLength,
  Validate,
} from 'class-validator';
import { PASSWORD_POLICY_REGEX } from '../../../../core/auth/password.service';
import {
  FSSAI_REGEX,
  IsFutureIndiaDateConstraint,
  PINCODE_REGEX,
  SHOP_ACT_REGEX,
} from '../../../../core/shop/licence.validator';

export class RegisterShopkeeperDto {
  @ApiProperty({ example: 'Ramesh Gupta', minLength: 2, maxLength: 60 })
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @Length(2, 60)
  ownerName!: string;

  @ApiProperty({ example: '9876543211' })
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @Matches(/^(?:\+91|91)?[6-9]\d{9}$/, {
    message: 'phone must be a valid 10-digit Indian mobile number starting with 6-9',
  })
  phone!: string;

  @ApiProperty({ example: 'ShopPass123', minLength: 8, maxLength: 64 })
  @IsString()
  @Matches(PASSWORD_POLICY_REGEX, {
    message: 'password must be 8-64 characters and contain at least one letter and one number',
  })
  password!: string;

  @ApiPropertyOptional({ example: 'ramesh.kirana@example.com' })
  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsEmail()
  @MaxLength(255)
  email?: string;

  @ApiProperty({ example: 'Gupta Super Kirana', minLength: 2, maxLength: 80 })
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @Length(2, 80)
  shopName!: string;

  @ApiProperty({ example: '12 MG Road, Indiranagar' })
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @Length(2, 255)
  addressLine!: string;

  @ApiProperty({ example: 'Bengaluru' })
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @Length(2, 80)
  city!: string;

  @ApiProperty({ example: 'Karnataka' })
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @Length(2, 80)
  state!: string;

  @ApiProperty({ example: '560038' })
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @Matches(PINCODE_REGEX, { message: 'pincode must be exactly 6 digits' })
  pincode!: string;

  @ApiProperty({ example: 'KA/BLR/2026/12345' })
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @Matches(SHOP_ACT_REGEX, {
    message: 'shopActLicenceNumber must be 5-30 characters (letters, digits, /, -, space)',
  })
  shopActLicenceNumber!: string;

  @ApiPropertyOptional({ example: '2028-12-31' })
  @IsOptional()
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))
  @Validate(IsFutureIndiaDateConstraint)
  shopActExpiryDate?: string;

  @ApiProperty({ example: '11223344556677' })
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @Matches(FSSAI_REGEX, { message: 'fssaiNumber must be exactly 14 digits' })
  fssaiNumber!: string;

  @ApiProperty({ example: '2028-06-30' })
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @Validate(IsFutureIndiaDateConstraint)
  fssaiExpiryDate!: string;

  // Swagger UI sends empty string fields when optional binary inputs are left blank
  @IsOptional()
  @Allow()
  shopActDocument?: unknown;

  @IsOptional()
  @Allow()
  fssaiDocument?: unknown;
}
