import { INestApplication, ValidationPipe, VersioningType } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { UserStatus } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { Pool } from 'pg';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from '../src/app.module';
import { applyRequestId } from '../src/common/middleware/request-id.middleware';
import { PasswordService } from '../src/core/auth/password.service';
import { ROLE_CODES } from '../src/core/roles/role.constants';
import { RolesService } from '../src/core/roles/roles.service';
import { PrismaService } from '../src/prisma/prisma.service';

describe('Database-backed roles & integrity (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let rolesService: RolesService;
  let passwordService: PasswordService;
  let pool: Pool;

  const testPhones = ['+919777222001', '+919777222002', '+919777222099'];

  beforeAll(async () => {
    const envPath = resolve(process.cwd(), '.env');
    if (existsSync(envPath)) {
      process.loadEnvFile(envPath);
    }

    pool = new Pool({ connectionString: process.env.DATABASE_URL });

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication<INestApplication<App>>();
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

    prisma = app.get(PrismaService);
    rolesService = app.get(RolesService);
    passwordService = app.get(PasswordService);

    await prisma.user.deleteMany({ where: { phone: { in: testPhones } } });

    const adminHash = await passwordService.hashPassword('AdminPass123');
    await prisma.user.create({
      data: {
        phone: '+919777222099',
        passwordHash: adminHash,
        roleId: rolesService.getIdByCode(ROLE_CODES.ADMIN),
        status: UserStatus.ACTIVE,
      },
    });
  });

  afterAll(async () => {
    if (prisma) {
      await prisma.user.deleteMany({ where: { phone: { in: testPhones } } });
    }
    if (pool) {
      await pool.end();
    }
    if (app) {
      await app.close();
    }
  });

  it('persists role_id on users & profiles, blocks cross-role logins and cross-role tokens', async () => {
    // Register customer
    await request(app.getHttpServer())
      .post('/api/v1/customer/auth/register')
      .send({
        fullName: 'Role Customer',
        phone: '9777222001',
        password: 'Password1',
      })
      .expect(201);

    const customerUser = await prisma.user.findUnique({
      where: { phone: '+919777222001' },
      include: { customerProfile: true, role: true },
    });
    const customerRoleId = rolesService.getIdByCode(ROLE_CODES.CUSTOMER);
    expect(customerUser?.roleId).toBe(customerRoleId);
    expect(customerUser?.customerProfile?.roleId).toBe(customerRoleId);

    // Register shopkeeper
    await request(app.getHttpServer())
      .post('/api/v1/shopkeeper/auth/register')
      .field('ownerName', 'Role Shopkeeper')
      .field('phone', '9777222002')
      .field('password', 'ShopPass123')
      .field('shopName', 'Role Kirana')
      .field('addressLine', '10 Main St')
      .field('city', 'Bengaluru')
      .field('state', 'Karnataka')
      .field('pincode', '560001')
      .field('shopActLicenceNumber', 'KA/ROLE/2026/01')
      .field('fssaiNumber', '99887766554433')
      .field('fssaiExpiryDate', '2029-12-31')
      .expect(201);

    const shopkeeperUser = await prisma.user.findUnique({
      where: { phone: '+919777222002' },
      include: { shopkeeperProfile: true, role: true },
    });
    const shopkeeperRoleId = rolesService.getIdByCode(ROLE_CODES.SHOPKEEPER);
    expect(shopkeeperUser?.roleId).toBe(shopkeeperRoleId);
    expect(shopkeeperUser?.shopkeeperProfile?.roleId).toBe(shopkeeperRoleId);

    // Cross-role login rejections (generic 401 INVALID_CREDENTIALS)
    const custOnShop = await request(app.getHttpServer())
      .post('/api/v1/shopkeeper/auth/login')
      .send({ phone: '9777222001', password: 'Password1' })
      .expect(401);
    expect(custOnShop.body).toMatchObject({ error: { code: 'INVALID_CREDENTIALS' } });

    const custOnAdmin = await request(app.getHttpServer())
      .post('/api/v1/admin/auth/login')
      .send({ phone: '9777222001', password: 'Password1' })
      .expect(401);
    expect(custOnAdmin.body).toMatchObject({ error: { code: 'INVALID_CREDENTIALS' } });

    const shopOnCust = await request(app.getHttpServer())
      .post('/api/v1/customer/auth/login')
      .send({ phone: '9777222002', password: 'ShopPass123' })
      .expect(401);
    expect(shopOnCust.body).toMatchObject({ error: { code: 'INVALID_CREDENTIALS' } });

    // Login each role on its own endpoint
    const custLogin = await request(app.getHttpServer())
      .post('/api/v1/customer/auth/login')
      .send({ phone: '9777222001', password: 'Password1' })
      .expect(200);
    const custToken = (custLogin.body as { data: { accessToken: string } }).data.accessToken;

    const shopLogin = await request(app.getHttpServer())
      .post('/api/v1/shopkeeper/auth/login')
      .send({ phone: '9777222002', password: 'ShopPass123' })
      .expect(200);
    const shopToken = (shopLogin.body as { data: { accessToken: string } }).data.accessToken;

    const admLogin = await request(app.getHttpServer())
      .post('/api/v1/admin/auth/login')
      .send({ phone: '9777222099', password: 'AdminPass123' })
      .expect(200);
    const admToken = (admLogin.body as { data: { accessToken: string } }).data.accessToken;

    // Cross-role 403 checks
    await request(app.getHttpServer())
      .get('/api/v1/shopkeeper/shop/me')
      .set('Authorization', `Bearer ${custToken}`)
      .expect(403);
    await request(app.getHttpServer())
      .get('/api/v1/admin/shops')
      .set('Authorization', `Bearer ${custToken}`)
      .expect(403);

    await request(app.getHttpServer())
      .get('/api/v1/customer/dashboard')
      .set('Authorization', `Bearer ${shopToken}`)
      .expect(403);
    await request(app.getHttpServer())
      .get('/api/v1/admin/shops')
      .set('Authorization', `Bearer ${shopToken}`)
      .expect(403);

    await request(app.getHttpServer())
      .get('/api/v1/customer/dashboard')
      .set('Authorization', `Bearer ${admToken}`)
      .expect(403);
    await request(app.getHttpServer())
      .get('/api/v1/shopkeeper/shop/me')
      .set('Authorization', `Bearer ${admToken}`)
      .expect(403);
  });

  it('enforces all 5 database-level role integrity constraints via raw SQL', async () => {
    const customerUser = await prisma.user.findUniqueOrThrow({
      where: { phone: '+919777222001' },
    });
    const shopkeeperUser = await prisma.user.findUniqueOrThrow({
      where: { phone: '+919777222002' },
    });

    // 1. Inserting a customer profile with role_id = 2 fails (CHECK constraint)
    await expect(
      pool.query(
        'INSERT INTO customer_profiles (id, user_id, role_id, full_name, updated_at) VALUES ($1, $2, 2, $3, NOW())',
        [randomUUID(), customerUser.id, 'Bad Role'],
      ),
    ).rejects.toThrow(/customer_profiles_role_id_check/);

    // 2. Inserting a customer profile for a SHOPKEEPER user fails (composite FK)
    await expect(
      pool.query(
        'INSERT INTO customer_profiles (id, user_id, role_id, full_name, updated_at) VALUES ($1, $2, 1, $3, NOW())',
        [randomUUID(), shopkeeperUser.id, 'Wrong Owner Role'],
      ),
    ).rejects.toThrow(/customer_profiles_user_id_role_id_fkey/);

    // 3. Inserting a user with a non-existent role_id fails (users_role_id_fkey)
    await expect(
      pool.query(
        'INSERT INTO users (id, phone, password_hash, role_id, updated_at) VALUES ($1, $2, $3, 99, NOW())',
        [randomUUID(), '+919777222888', 'hash'],
      ),
    ).rejects.toThrow(/users_role_id_fkey/);

    // 4. Deleting a role that has users fails (ON DELETE RESTRICT)
    await expect(pool.query('DELETE FROM roles WHERE id = 1')).rejects.toThrow(
      /users_role_id_fkey/,
    );

    // 5. Updating roles.id for a used role fails (ON UPDATE RESTRICT)
    await expect(pool.query('UPDATE roles SET id = 99 WHERE id = 1')).rejects.toThrow(
      /users_role_id_fkey/,
    );
  });
});
