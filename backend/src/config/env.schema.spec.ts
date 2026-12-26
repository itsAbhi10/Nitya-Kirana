import { validateEnv } from './env.schema';

describe('Environment configuration validation (validateEnv)', () => {
  const validEnv: Record<string, string> = {
    NODE_ENV: 'development',
    PORT: '3000',
    DATABASE_URL: 'postgresql://postgres:secret@localhost:5432/nitya_kirana',
    CORS_ORIGINS: 'http://localhost:3000, http://localhost:5173',
    LOG_LEVEL: 'debug',
    JWT_ACCESS_SECRET: 'a-very-long-access-secret-key-that-is-at-least-32-chars',
    JWT_REFRESH_SECRET: 'a-very-long-refresh-secret-key-that-is-at-least-32-chars',
    JWT_ACCESS_TTL: '15m',
    JWT_REFRESH_TTL: '30d',
  };

  it('should parse and return typed config for valid environment variables', () => {
    const parsed = validateEnv(validEnv);

    expect(parsed.NODE_ENV).toBe('development');
    expect(parsed.PORT).toBe(3000);
    expect(parsed.CORS_ORIGINS).toEqual(['http://localhost:3000', 'http://localhost:5173']);
    expect(parsed.LOG_LEVEL).toBe('debug');
  });

  it('should throw a clear error when a required variable is missing', () => {
    const { DATABASE_URL: _, ...missingDb } = validEnv;
    void _;

    expect(() => validateEnv(missingDb)).toThrow(/Environment configuration validation failed/);
    expect(() => validateEnv(missingDb)).toThrow(/DATABASE_URL/);
  });

  it('should throw when PORT is not a valid port number', () => {
    expect(() => validateEnv({ ...validEnv, PORT: '70000' })).toThrow(/PORT/);
    expect(() => validateEnv({ ...validEnv, PORT: 'abc' })).toThrow(/PORT/);
  });

  it('should throw when JWT secrets are shorter than 32 characters', () => {
    expect(() => validateEnv({ ...validEnv, JWT_ACCESS_SECRET: 'too-short' })).toThrow(
      /JWT_ACCESS_SECRET/,
    );
    expect(() => validateEnv({ ...validEnv, JWT_REFRESH_SECRET: 'too-short' })).toThrow(
      /JWT_REFRESH_SECRET/,
    );
  });

  it('should throw when DATABASE_URL is not a PostgreSQL URL', () => {
    expect(() => validateEnv({ ...validEnv, DATABASE_URL: 'mysql://localhost/db' })).toThrow(
      /DATABASE_URL/,
    );
  });

  it('should default CORS_ORIGINS to http://localhost:5173 and reject wildcard *', () => {
    const { CORS_ORIGINS: _, ...withoutCors } = validEnv;
    void _;
    expect(validateEnv(withoutCors).CORS_ORIGINS).toEqual(['http://localhost:5173']);
    expect(() => validateEnv({ ...validEnv, CORS_ORIGINS: '*' })).toThrow(/CORS_ORIGINS/);
  });
});
