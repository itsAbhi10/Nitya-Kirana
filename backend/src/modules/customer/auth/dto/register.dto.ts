import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsEmail, IsOptional, IsString, Length, Matches, MaxLength } from 'class-validator';
import { PASSWORD_POLICY_REGEX } from '../../../../core/auth/password.service';

export class RegisterCustomerDto {
  @ApiProperty({ example: 'Aarav Sharma', minLength: 2, maxLength: 60 })
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @Length(2, 60)
  fullName!: string;

  @ApiProperty({
    example: '9876543210',
    description: '10-digit Indian mobile number starting 6-9, with optional +91 or 91 prefix',
  })
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @Matches(/^(?:\+91|91)?[6-9]\d{9}$/, {
    message: 'phone must be a valid 10-digit Indian mobile number starting with 6-9',
  })
  phone!: string;

  @ApiProperty({
    example: 'Kirana123',
    minLength: 8,
    maxLength: 64,
    description: '8-64 characters with at least one letter and one number',
  })
  @IsString()
  @Matches(PASSWORD_POLICY_REGEX, {
    message: 'password must be 8-64 characters and contain at least one letter and one number',
  })
  password!: string;

  @ApiPropertyOptional({ example: 'aarav@example.com' })
  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsEmail()
  @MaxLength(255)
  email?: string;
}
