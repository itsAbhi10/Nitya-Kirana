import { INestApplication, ValidationPipe, VersioningType } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test, TestingModule } from '@nestjs/testing';
import { ShopReviewAction, ShopStatus, UserStatus } from '@prisma/client';
import { existsSync } from 'node:fs';
import { rm } from 'node:fs/promises';
import { resolve } from 'node:path';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from '../src/app.module';
import { applyRequestId } from '../src/common/middleware/request-id.middleware';
import { AppEnv } from '../src/config/env.schema';
import { PasswordService } from '../src/core/auth/password.service';
import { TokenService } from '../src/core/auth/token.service';
import { ROLE_CODES } from '../src/core/roles/role.constants';
import { RolesService } from '../src/core/roles/roles.service';
import { PrismaService } from '../src/prisma/prisma.service';

const SAMPLE_PDF = Buffer.from('%PDF-1.4\n1 0 obj\n<<>>\nendobj\ntrailer\n<<>>\n%%EOF\n');

describe('Admin Web App endpoints & CORS (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let tokenService: TokenService;
  let passwordService: PasswordService;
  let rolesService: RolesService;

  const testPhones = [
    '+919555111001',
    '+919555111002',
    '+919555111003',
    '+919555111099', // test admin
  ];
  const createdShopIds: string[] = [];

  beforeAll(async () => {
    const envPath = resolve(process.cwd(), '.env');
    if (existsSync(envPath)) {
      process.loadEnvFile(envPath);
    }

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication<INestApplication<App>>();
    app.use(applyRequestId);

    const configService = app.get<ConfigService<AppEnv, true>>(ConfigService);
    const corsOrigins = configService.get('CORS_ORIGINS', { infer: true });
    app.enableCors({
      origin: corsOrigins,
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
      allowedHeaders: ['Authorization', 'Content-Type'],
      credentials: false,
    });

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

    prisma = app.get(PrismaService);
    tokenService = app.get(TokenService);
    passwordService = app.get(PasswordService);
    rolesService = app.get(RolesService);

    await prisma.shopReviewEvent.deleteMany({
      where: { admin: { phone: { in: testPhones } } },
    });
    await prisma.user.deleteMany({
      where: { phone: { in: testPhones } },
    });

    const adminHash = await passwordService.hashPassword('AdminPass123');
    await prisma.user.create({
      data: {
        phone: '+919555111099',
        passwordHash: adminHash,
        roleId: rolesService.getIdByCode(ROLE_CODES.ADMIN),
        status: UserStatus.ACTIVE,
      },
    });
  });

  afterAll(async () => {
    if (prisma) {
      await prisma.shopReviewEvent.deleteMany({
        where: { admin: { phone: { in: testPhones } } },
      });
      await prisma.user.deleteMany({
        where: { phone: { in: testPhones } },
      });
    }
    for (const shopId of createdShopIds) {
      await rm(resolve(process.cwd(), 'storage/private/shops', shopId), {
        recursive: true,
        force: true,
      }).catch(() => undefined);
    }
    if (app) {
      await app.close();
    }
  });

  it('handles CORS preflight for allowed vs disallowed origins', async () => {
    const allowedOrigin = 'http://localhost:5173';
    const allowedRes = await request(app.getHttpServer())
      .options('/api/v1/admin/dashboard/summary')
      .set('Origin', allowedOrigin)
      .set('Access-Control-Request-Method', 'GET')
      .set('Access-Control-Request-Headers', 'Authorization, Content-Type')
      .expect(204);

    expect(allowedRes.headers['access-control-allow-origin']).toBe(allowedOrigin);
    expect(allowedRes.headers['access-control-allow-credentials']).toBeUndefined();

    const deniedRes = await request(app.getHttpServer())
      .options('/api/v1/admin/dashboard/summary')
      .set('Origin', 'http://evil.example.com')
      .set('Access-Control-Request-Method', 'GET')
      .expect(204);

    expect(deniedRes.headers['access-control-allow-origin']).toBeUndefined();
  });

  it('supports dashboard summary, customers list, suspend/reactivate, and role guards', async () => {
    // Seed 2 customers via register
    await request(app.getHttpServer())
      .post('/api/v1/customer/auth/register')
      .send({ fullName: 'Ananya Rao', phone: '9555111001', password: 'Password1' })
      .expect(201);

    await request(app.getHttpServer())
      .post('/api/v1/customer/auth/register')
      .send({ fullName: 'Vikram Patel', phone: '9555111002', password: 'Password1' })
      .expect(201);

    // Seed 1 shopkeeper with both PDFs (PENDING_REVIEW)
    await request(app.getHttpServer())
      .post('/api/v1/shopkeeper/auth/register')
      .field('ownerName', 'Mohan Das')
      .field('phone', '9555111003')
      .field('password', 'ShopPass123')
      .field('shopName', 'Das Provision Store')
      .field('addressLine', '100 Bazaar Road')
      .field('city', 'Mysuru')
      .field('state', 'Karnataka')
      .field('pincode', '570001')
      .field('shopActLicenceNumber', 'KA/MYS/2026/001')
      .field('fssaiNumber', '88887777666601')
      .field('fssaiExpiryDate', '2029-12-31')
      .attach('shopActDocument', SAMPLE_PDF, 'act.pdf')
      .attach('fssaiDocument', SAMPLE_PDF, 'fssai.pdf')
      .expect(201);

    const shopLogin1 = await request(app.getHttpServer())
      .post('/api/v1/shopkeeper/auth/login')
      .send({ phone: '9555111003', password: 'ShopPass123' })
      .expect(200);
    const shopId = (shopLogin1.body as { data: { shop: { id: string } } }).data.shop.id;
    const shopToken = (shopLogin1.body as { data: { accessToken: string } }).data.accessToken;
    createdShopIds.push(shopId);

    const admLogin = await request(app.getHttpServer())
      .post('/api/v1/admin/auth/login')
      .send({ phone: '9555111099', password: 'AdminPass123' })
      .expect(200);
    const admToken = (admLogin.body as { data: { accessToken: string } }).data.accessToken;

    // Customer & Shopkeeper tokens get 403 on all new admin routes
    const custToken = (
      await tokenService.signAccessToken(
        '00000000-0000-0000-0000-000000000051',
        ROLE_CODES.CUSTOMER,
        1,
      )
    ).accessToken;

    for (const token of [custToken, shopToken]) {
      await request(app.getHttpServer())
        .get('/api/v1/admin/dashboard/summary')
        .set('Authorization', `Bearer ${token}`)
        .expect(403);
      await request(app.getHttpServer())
        .get('/api/v1/admin/customers')
        .set('Authorization', `Bearer ${token}`)
        .expect(403);
      await request(app.getHttpServer())
        .post(`/api/v1/admin/shops/${shopId}/suspend`)
        .set('Authorization', `Bearer ${token}`)
        .send({ reason: 'Not allowed for non-admins' })
        .expect(403);
      await request(app.getHttpServer())
        .post(`/api/v1/admin/shops/${shopId}/reactivate`)
        .set('Authorization', `Bearer ${token}`)
        .send({})
        .expect(403);
    }

    // Dashboard summary
    const summaryRes = await request(app.getHttpServer())
      .get('/api/v1/admin/dashboard/summary')
      .set('Authorization', `Bearer ${admToken}`)
      .expect(200);

    const summaryData = (
      summaryRes.body as {
        data: {
          shops: { PENDING_REVIEW: number; total: number };
          customers: { total: number; last7Days: number };
          oldestPendingReview: { shopId: string; shopName: string } | null;
        };
      }
    ).data;
    expect(summaryData.shops.PENDING_REVIEW).toBeGreaterThanOrEqual(1);
    expect(summaryData.shops.total).toBeGreaterThanOrEqual(1);
    expect(summaryData.customers.total).toBeGreaterThanOrEqual(2);
    expect(summaryData.customers.last7Days).toBeGreaterThanOrEqual(2);
    expect(summaryData.oldestPendingReview).not.toBeNull();

    // Customers list: pagination, search, masked phone, no passwordHash
    const custListRes = await request(app.getHttpServer())
      .get('/api/v1/admin/customers?page=1&limit=1')
      .set('Authorization', `Bearer ${admToken}`)
      .expect(200);

    const custList = (
      custListRes.body as {
        data: {
          items: Array<{ id: string; name: string; phone: string; passwordHash?: unknown }>;
          meta: { limit: number; total: number };
        };
      }
    ).data;
    expect(custList.items).toHaveLength(1);
    expect(custList.meta.limit).toBe(1);
    expect(custList.meta.total).toBeGreaterThanOrEqual(2);
    expect(custList.items[0].phone).toMatch(/^\+91XXXXXX\d{4}$/);
    expect(custList.items[0].passwordHash).toBeUndefined();

    const searchRes = await request(app.getHttpServer())
      .get('/api/v1/admin/customers?search=Ananya')
      .set('Authorization', `Bearer ${admToken}`)
      .expect(200);
    expect(
      (searchRes.body as { data: { items: Array<{ name: string }> } }).data.items.some(
        (c) => c.name === 'Ananya Rao',
      ),
    ).toBe(true);

    // Cannot suspend a PENDING_REVIEW shop -> 409 INVALID_STATE_TRANSITION
    const badSuspend = await request(app.getHttpServer())
      .post(`/api/v1/admin/shops/${shopId}/suspend`)
      .set('Authorization', `Bearer ${admToken}`)
      .send({ reason: 'Cannot suspend before approval' })
      .expect(409);
    expect(badSuspend.body).toMatchObject({ error: { code: 'INVALID_STATE_TRANSITION' } });

    // Approve first
    await request(app.getHttpServer())
      .post(`/api/v1/admin/shops/${shopId}/approve`)
      .set('Authorization', `Bearer ${admToken}`)
      .send({ shopActVerified: true, fssaiVerified: true })
      .expect(200);

    // Cannot reactivate an APPROVED shop -> 409 INVALID_STATE_TRANSITION
    const badReactivate = await request(app.getHttpServer())
      .post(`/api/v1/admin/shops/${shopId}/reactivate`)
      .set('Authorization', `Bearer ${admToken}`)
      .send({})
      .expect(409);
    expect(badReactivate.body).toMatchObject({ error: { code: 'INVALID_STATE_TRANSITION' } });

    // Suspend APPROVED shop -> SUSPENDED
    const suspendReason = 'Multiple expired dairy product complaints from customers.';
    const suspendRes = await request(app.getHttpServer())
      .post(`/api/v1/admin/shops/${shopId}/suspend`)
      .set('Authorization', `Bearer ${admToken}`)
      .send({ reason: suspendReason })
      .expect(200);
    expect(suspendRes.body).toMatchObject({
      data: {
        status: ShopStatus.SUSPENDED,
        suspensionReason: suspendReason,
      },
    });

    // Suspended shopkeeper still logs in and sees SUSPENDED + suspensionReason
    const suspendedLogin = await request(app.getHttpServer())
      .post('/api/v1/shopkeeper/auth/login')
      .send({ phone: '9555111003', password: 'ShopPass123' })
      .expect(200);
    expect(suspendedLogin.body).toMatchObject({
      data: {
        shop: {
          id: shopId,
          status: ShopStatus.SUSPENDED,
          suspensionReason: suspendReason,
        },
      },
    });

    const suspendedMe = await request(app.getHttpServer())
      .get('/api/v1/shopkeeper/shop/me')
      .set('Authorization', `Bearer ${shopToken}`)
      .expect(200);
    expect(suspendedMe.body).toMatchObject({
      data: {
        status: ShopStatus.SUSPENDED,
        suspensionReason: suspendReason,
      },
    });

    // Reactivate SUSPENDED shop -> APPROVED
    const reactivateRes = await request(app.getHttpServer())
      .post(`/api/v1/admin/shops/${shopId}/reactivate`)
      .set('Authorization', `Bearer ${admToken}`)
      .send({ note: 'Compliance verified again' })
      .expect(200);

    const detailBody = (
      reactivateRes.body as {
        data: {
          status: ShopStatus;
          suspensionReason: string | null;
          documents: Array<{ id: string }>;
          reviewEvents: Array<{ action: ShopReviewAction; adminDisplayName: string }>;
        };
      }
    ).data;
    expect(detailBody.status).toBe(ShopStatus.APPROVED);
    expect(detailBody.suspensionReason).toBeNull();
    expect(detailBody.documents[0].id).toBeDefined();
    expect(detailBody.reviewEvents[0].action).toBe(ShopReviewAction.REACTIVATED);
    expect(detailBody.reviewEvents[0].adminDisplayName).toMatch(/^Admin \(\+91XXXXXX\d{4}\)$/);
  });
});
