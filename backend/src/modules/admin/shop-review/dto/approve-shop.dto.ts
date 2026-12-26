import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { Equals, IsBoolean, IsOptional, IsString, MaxLength } from 'class-validator';

export class ApproveShopDto {
  @ApiProperty({ example: true })
  @IsBoolean()
  @Equals(true, { message: 'shopActVerified must be true to approve' })
  shopActVerified!: boolean;

  @ApiProperty({ example: true })
  @IsBoolean()
  @Equals(true, { message: 'fssaiVerified must be true to approve' })
  fssaiVerified!: boolean;

  @ApiPropertyOptional({ example: 'Verified both licences on portal', maxLength: 500 })
  @IsOptional()
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @MaxLength(500)
  note?: string;
}
