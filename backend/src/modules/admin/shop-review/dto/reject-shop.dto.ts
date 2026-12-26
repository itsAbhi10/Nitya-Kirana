import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsBoolean, IsOptional, IsString, Length } from 'class-validator';

export class RejectShopDto {
  @ApiProperty({
    example: 'FSSAI licence image is blurry; please upload a clear copy.',
    minLength: 10,
    maxLength: 500,
  })
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @Length(10, 500)
  reason!: string;

  @ApiPropertyOptional({ example: true })
  @IsOptional()
  @IsBoolean()
  shopActVerified?: boolean;

  @ApiPropertyOptional({ example: false })
  @IsOptional()
  @IsBoolean()
  fssaiVerified?: boolean;
}
