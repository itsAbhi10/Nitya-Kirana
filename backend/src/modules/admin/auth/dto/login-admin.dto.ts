import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsNotEmpty, IsString, Matches } from 'class-validator';

export class LoginAdminDto {
  @ApiProperty({ example: '9000000001' })
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @Matches(/^(?:\+91|91)?[6-9]\d{9}$/, {
    message: 'phone must be a valid 10-digit Indian mobile number starting with 6-9',
  })
  phone!: string;

  @ApiProperty({ example: 'AdminPass123' })
  @IsString()
  @IsNotEmpty()
  password!: string;
}
