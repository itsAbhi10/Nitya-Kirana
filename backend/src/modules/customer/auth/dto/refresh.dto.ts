import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString } from 'class-validator';

export class RefreshTokenDto {
  @ApiProperty({ example: 'base64url-refresh-token' })
  @IsString()
  @IsNotEmpty()
  refreshToken!: string;
}
