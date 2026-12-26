import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { AppEnv } from '../../config/env.schema';
import { RoleCode } from '../roles/role.constants';

const TTL_PATTERN = /^(\d+)([smhd])$/i;
const UNIT_SECONDS: Record<string, number> = {
  s: 1,
  m: 60,
  h: 3600,
  d: 86400,
};

export function parseTtlToSeconds(ttl: string): number {
  const trimmed = ttl.trim();
  if (/^\d+$/.test(trimmed)) {
    return Number(trimmed);
  }
  const match = TTL_PATTERN.exec(trimmed);
  if (!match) {
    throw new Error(`Invalid TTL format: "${ttl}". Expected e.g. 900, 15m, 1h, 30d.`);
  }
  const value = Number(match[1]);
  const unit = match[2].toLowerCase();
  return value * UNIT_SECONDS[unit];
}

export interface SignedAccessToken {
  accessToken: string;
  expiresIn: number;
}

export interface GeneratedRefreshToken {
  token: string;
  tokenHash: string;
  expiresAt: Date;
}

@Injectable()
export class TokenService {
  private readonly accessSecret: string;
  private readonly accessTtlSeconds: number;
  private readonly refreshTtlSeconds: number;

  constructor(
    private readonly jwtService: JwtService,
    configService: ConfigService<AppEnv, true>,
  ) {
    this.accessSecret = configService.get('JWT_ACCESS_SECRET', { infer: true });
    this.accessTtlSeconds = parseTtlToSeconds(configService.get('JWT_ACCESS_TTL', { infer: true }));
    this.refreshTtlSeconds = parseTtlToSeconds(
      configService.get('JWT_REFRESH_TTL', { infer: true }),
    );
  }

  async signAccessToken(
    userId: string,
    role: RoleCode,
    roleId?: number,
  ): Promise<SignedAccessToken> {
    const accessToken = await this.jwtService.signAsync(
      {
        sub: userId,
        role,
        ...(roleId !== undefined ? { roleId } : {}),
      },
      {
        secret: this.accessSecret,
        expiresIn: this.accessTtlSeconds,
      },
    );

    return {
      accessToken,
      expiresIn: this.accessTtlSeconds,
    };
  }

  generateRefreshToken(): GeneratedRefreshToken {
    const token = randomBytes(64).toString('base64url');
    const tokenHash = this.hashRefreshToken(token);
    const expiresAt = new Date(Date.now() + this.refreshTtlSeconds * 1000);

    return {
      token,
      tokenHash,
      expiresAt,
    };
  }

  hashRefreshToken(token: string): string {
    return createHash('sha256').update(token).digest('hex');
  }

  constantTimeEqual(a: string, b: string): boolean {
    const bufA = Buffer.from(a, 'utf8');
    const bufB = Buffer.from(b, 'utf8');
    if (bufA.length !== bufB.length) {
      return false;
    }
    return timingSafeEqual(bufA, bufB);
  }
}
