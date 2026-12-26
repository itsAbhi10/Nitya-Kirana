import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { AppEnv } from '../../config/env.schema';
import { ROLE_CODES } from '../roles/role.constants';
import { parseTtlToSeconds, TokenService } from './token.service';

describe('TokenService', () => {
  const mockConfigService = {
    get: jest.fn((key: keyof AppEnv) => {
      const values: Partial<AppEnv> = {
        JWT_ACCESS_SECRET: 'test-access-secret-with-at-least-32-characters',
        JWT_REFRESH_SECRET: 'test-refresh-secret-with-at-least-32-characters',
        JWT_ACCESS_TTL: '15m',
        JWT_REFRESH_TTL: '30d',
      };
      return values[key];
    }),
  } as unknown as ConfigService<AppEnv, true>;

  const jwtService = new JwtService();
  const tokenService = new TokenService(jwtService, mockConfigService);

  describe('parseTtlToSeconds', () => {
    it('parses seconds, minutes, hours, days, and numeric strings', () => {
      expect(parseTtlToSeconds('45s')).toBe(45);
      expect(parseTtlToSeconds('15m')).toBe(900);
      expect(parseTtlToSeconds('2h')).toBe(7200);
      expect(parseTtlToSeconds('30d')).toBe(2592000);
      expect(parseTtlToSeconds('600')).toBe(600);
    });

    it('throws on invalid TTL strings', () => {
      expect(() => parseTtlToSeconds('15w')).toThrow();
    });
  });

  it('signs and verifies access tokens with sub, role, and optional roleId', async () => {
    const { accessToken, expiresIn } = await tokenService.signAccessToken(
      'user-123',
      ROLE_CODES.CUSTOMER,
      1,
    );

    expect(expiresIn).toBe(900);
    const decoded = await jwtService.verifyAsync<{ sub: string; role: string; roleId: number }>(
      accessToken,
      {
        secret: 'test-access-secret-with-at-least-32-characters',
      },
    );
    expect(decoded.sub).toBe('user-123');
    expect(decoded.role).toBe(ROLE_CODES.CUSTOMER);
    expect(decoded.roleId).toBe(1);
  });

  it('generates opaque refresh tokens and deterministic SHA-256 hashes', () => {
    const generated = tokenService.generateRefreshToken();

    expect(generated.token.length).toBeGreaterThan(60);
    expect(generated.tokenHash).toHaveLength(64);
    expect(tokenService.hashRefreshToken(generated.token)).toBe(generated.tokenHash);
    expect(generated.expiresAt.getTime()).toBeGreaterThan(Date.now());
  });

  it('performs constant-time string comparisons', () => {
    expect(tokenService.constantTimeEqual('abc123', 'abc123')).toBe(true);
    expect(tokenService.constantTimeEqual('abc123', 'abc124')).toBe(false);
    expect(tokenService.constantTimeEqual('short', 'longer')).toBe(false);
  });
});
