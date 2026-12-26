import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString } from 'class-validator';

export class AdminLogoutDto {
  @ApiProperty({ example: 'base64url-refresh-token' })
  @IsString()
  @IsNotEmpty()
  refreshToken!: string;
}
