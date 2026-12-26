import { INestApplication, ValidationPipe, VersioningType } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from '../src/app.module';
import { applyRequestId } from '../src/common/middleware/request-id.middleware';
import { TokenService } from '../src/core/auth/token.service';
import { ROLE_CODES } from '../src/core/roles/role.constants';
import { PrismaService } from '../src/prisma/prisma.service';

async function createTestApp(): Promise<{
  app: INestApplication<App>;
  prisma: PrismaService;
  tokenService: TokenService;
}> {
  const moduleFixture: TestingModule = await Test.createTestingModule({
    imports: [AppModule],
  }).compile();

  const app = moduleFixture.createNestApplication<INestApplication<App>>();
  app.use(applyRequestId);
  app.setGlobalPrefix('api');
  app.enableVersioning({
    type: VersioningType.URI,
    defaultVersion: '1',
  });
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  await app.init();

  return {
    app,
    prisma: app.get(PrismaService),
    tokenService: app.get(TokenService),
  };
}

describe('Customer module (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let tokenService: TokenService;

  const testPhones = ['+919999888001', '+919999888002', '+919999888003'];

  beforeAll(async () => {
    const envPath = resolve(process.cwd(), '.env');
    if (existsSync(envPath)) {
      process.loadEnvFile(envPath);
    }

    const setup = await createTestApp();
    app = setup.app;
    prisma = setup.prisma;
    tokenService = setup.tokenService;

    await prisma.user.deleteMany({
      where: { phone: { in: testPhones } },
    });
  });

  afterAll(async () => {
    if (prisma) {
      await prisma.user.deleteMany({
        where: { phone: { in: testPhones } },
      });
    }
    if (app) {
      await app.close();
    }
  });

  it('registers a customer, hashes password with argon2id, and rejects duplicates & invalid phones', async () => {
    const invalidRes = await request(app.getHttpServer())
      .post('/api/v1/customer/auth/register')
      .send({
        fullName: 'Test User',
        phone: '1234567890',
        password: 'Password1',
      })
      .expect(400);

    expect(invalidRes.body).toMatchObject({
      error: { code: 'VALIDATION_ERROR' },
    });

    const registerRes = await request(app.getHttpServer())
      .post('/api/v1/customer/auth/register')
      .send({
        fullName: 'Aarav Sharma',
        phone: '9999888001',
        password: 'Password1',
        email: 'aarav.e2e@example.com',
      })
      .expect(201);

    expect(registerRes.body).toMatchObject({
      data: {
        fullName: 'Aarav Sharma',
        phone: '+91XXXXXX8001',
        message: 'Registered. Please log in.',
      },
    });

    const userInDb = await prisma.user.findUnique({
      where: { phone: '+919999888001' },
    });
    expect(userInDb).not.toBeNull();
    expect(userInDb?.passwordHash.startsWith('$argon2id$')).toBe(true);
    expect(userInDb?.passwordHash).not.toContain('Password1');

    const dupRes = await request(app.getHttpServer())
      .post('/api/v1/customer/auth/register')
      .send({
        fullName: 'Aarav Sharma',
        phone: '+919999888001',
        password: 'Password1',
      })
      .expect(409);

    expect(dupRes.body).toMatchObject({
      error: { code: 'PHONE_ALREADY_REGISTERED' },
    });
  });

  it('logs in, rejects wrong password, accesses profile & dashboard, and enforces auth/role guards', async () => {
    const wrongPassRes = await request(app.getHttpServer())
      .post('/api/v1/customer/auth/login')
      .send({
        phone: '9999888001',
        password: 'WrongPassword1',
      })
      .expect(401);

    expect(wrongPassRes.body).toMatchObject({
      error: { code: 'INVALID_CREDENTIALS' },
    });

    const loginRes = await request(app.getHttpServer())
      .post('/api/v1/customer/auth/login')
      .send({
        phone: '919999888001',
        password: 'Password1',
      })
      .expect(200);

    const { accessToken, refreshToken } = (
      loginRes.body as {
        data: { accessToken: string; refreshToken: string; expiresIn: number };
      }
    ).data;

    expect(accessToken).toBeDefined();
    expect(refreshToken).toBeDefined();

    const sessionInDb = await prisma.session.findUnique({
      where: { refreshTokenHash: tokenService.hashRefreshToken(refreshToken) },
    });
    expect(sessionInDb).not.toBeNull();
    expect(sessionInDb?.refreshTokenHash).not.toBe(refreshToken);

    // Protected routes without token -> 401
    await request(app.getHttpServer()).get('/api/v1/customer/profile/me').expect(401);
    await request(app.getHttpServer()).get('/api/v1/customer/dashboard').expect(401);

    // Non-customer role -> 403
    const shopkeeperToken = await tokenService.signAccessToken(
      '00000000-0000-0000-0000-000000000099',
      ROLE_CODES.SHOPKEEPER,
    );
    await request(app.getHttpServer())
      .get('/api/v1/customer/profile/me')
      .set('Authorization', `Bearer ${shopkeeperToken.accessToken}`)
      .expect(403);
    await request(app.getHttpServer())
      .get('/api/v1/customer/dashboard')
      .set('Authorization', `Bearer ${shopkeeperToken.accessToken}`)
      .expect(403);

    // Customer GET & PATCH /profile/me
    const profileRes = await request(app.getHttpServer())
      .get('/api/v1/customer/profile/me')
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(200);

    expect(profileRes.body).toMatchObject({
      data: {
        fullName: 'Aarav Sharma',
        phone: '+919999888001',
        email: 'aarav.e2e@example.com',
      },
    });

    const patchRes = await request(app.getHttpServer())
      .patch('/api/v1/customer/profile/me')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ fullName: 'Aarav K. Sharma' })
      .expect(200);

    expect(patchRes.body).toMatchObject({
      data: { fullName: 'Aarav K. Sharma' },
    });

    // Customer GET /dashboard
    const dashboardRes = await request(app.getHttpServer())
      .get('/api/v1/customer/dashboard')
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(200);

    expect(dashboardRes.body).toMatchObject({
      data: {
        greeting: 'Hello, Aarav',
        customer: { fullName: 'Aarav K. Sharma' },
        summary: { activeOrders: 0, totalOrders: 0 },
        nearbyShops: [],
        recentOrders: [],
        notices: [],
      },
    });
  });

  it('rotates refresh tokens, revokes all sessions on reuse, and revokes on logout', async () => {
    await request(app.getHttpServer())
      .post('/api/v1/customer/auth/register')
      .send({
        fullName: 'Priya Nair',
        phone: '9999888002',
        password: 'Password1',
      })
      .expect(201);

    const login1 = await request(app.getHttpServer())
      .post('/api/v1/customer/auth/login')
      .send({ phone: '9999888002', password: 'Password1' })
      .expect(200);
    const token1 = (login1.body as { data: { refreshToken: string } }).data.refreshToken;

    const login2 = await request(app.getHttpServer())
      .post('/api/v1/customer/auth/login')
      .send({ phone: '9999888002', password: 'Password1' })
      .expect(200);
    const token2 = (login2.body as { data: { refreshToken: string; accessToken: string } }).data;

    // Rotate token1 -> token1b
    const refreshRes = await request(app.getHttpServer())
      .post('/api/v1/customer/auth/refresh')
      .send({ refreshToken: token1 })
      .expect(200);
    const token1b = (refreshRes.body as { data: { refreshToken: string } }).data.refreshToken;
    expect(token1b).not.toBe(token1);

    // Reuse old token1 -> 401 and revokes ALL sessions (including token1b & token2)
    const reuseRes = await request(app.getHttpServer())
      .post('/api/v1/customer/auth/refresh')
      .send({ refreshToken: token1 })
      .expect(401);
    expect(reuseRes.body).toMatchObject({
      error: { code: 'INVALID_REFRESH_TOKEN' },
    });

    await request(app.getHttpServer())
      .post('/api/v1/customer/auth/refresh')
      .send({ refreshToken: token2.refreshToken })
      .expect(401);

    // New login + logout revokes session
    const login3 = await request(app.getHttpServer())
      .post('/api/v1/customer/auth/login')
      .send({ phone: '9999888002', password: 'Password1' })
      .expect(200);
    const session3 = (login3.body as { data: { accessToken: string; refreshToken: string } }).data;

    await request(app.getHttpServer())
      .post('/api/v1/customer/auth/logout')
      .set('Authorization', `Bearer ${session3.accessToken}`)
      .send({ refreshToken: session3.refreshToken })
      .expect(204);

    // Calling logout again still returns 204
    await request(app.getHttpServer())
      .post('/api/v1/customer/auth/logout')
      .set('Authorization', `Bearer ${session3.accessToken}`)
      .send({ refreshToken: session3.refreshToken })
      .expect(204);

    await request(app.getHttpServer())
      .post('/api/v1/customer/auth/refresh')
      .send({ refreshToken: session3.refreshToken })
      .expect(401);
  });

  it('locks account for 15 minutes after 5 consecutive failed logins', async () => {
    // Use an isolated app instance so the 5/min/IP login rate limiter doesn't interfere with earlier tests
    const isolated = await createTestApp();
    try {
      await request(isolated.app.getHttpServer())
        .post('/api/v1/customer/auth/register')
        .send({
          fullName: 'Lock Test',
          phone: '9999888003',
          password: 'Password1',
        })
        .expect(201);

      for (let i = 0; i < 4; i++) {
        await request(isolated.app.getHttpServer())
          .post('/api/v1/customer/auth/login')
          .send({ phone: '9999888003', password: 'WrongPassword1' })
          .expect(401);
      }

      const fifthRes = await request(isolated.app.getHttpServer())
        .post('/api/v1/customer/auth/login')
        .send({ phone: '9999888003', password: 'WrongPassword1' })
        .expect(423);

      expect(fifthRes.body).toMatchObject({
        error: { code: 'ACCOUNT_LOCKED' },
      });
    } finally {
      await isolated.app.close();
    }
  });
});
