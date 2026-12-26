import { INestApplication, ValidationPipe, VersioningType } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { ShopDocumentType, ShopStatus, UserStatus } from '@prisma/client';
import { existsSync } from 'node:fs';
import { rm } from 'node:fs/promises';
import { resolve } from 'node:path';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from '../src/app.module';
import { applyRequestId } from '../src/common/middleware/request-id.middleware';
import { PasswordService } from '../src/core/auth/password.service';
import { TokenService } from '../src/core/auth/token.service';
import { MAX_FILE_SIZE_BYTES } from '../src/core/files/file-validation.service';
import { ROLE_CODES } from '../src/core/roles/role.constants';
import { RolesService } from '../src/core/roles/roles.service';
import { PrismaService } from '../src/prisma/prisma.service';

const SAMPLE_PDF = Buffer.from('%PDF-1.4\n1 0 obj\n<<>>\nendobj\ntrailer\n<<>>\n%%EOF\n');
const SAMPLE_TXT_AS_PDF = Buffer.from('Plain text pretending to be a PDF');

async function createE2eApp(): Promise<{
  app: INestApplication<App>;
  prisma: PrismaService;
  tokenService: TokenService;
  passwordService: PasswordService;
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
    passwordService: app.get(PasswordService),
  };
}

async function cleanupTestData(prisma: PrismaService, phones: string[]): Promise<void> {
  await prisma.shopReviewEvent.deleteMany({
    where: { admin: { phone: { in: phones } } },
  });
  await prisma.user.deleteMany({
    where: { phone: { in: phones } },
  });
}

describe('Shopkeeper & Admin modules (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let tokenService: TokenService;
  let passwordService: PasswordService;

  const testPhones = [
    '+919888111001',
    '+919888111002',
    '+919888111003',
    '+919888111099', // test admin
  ];
  const createdShopIds: string[] = [];

  beforeAll(async () => {
    const envPath = resolve(process.cwd(), '.env');
    if (existsSync(envPath)) {
      process.loadEnvFile(envPath);
    }

    const setup = await createE2eApp();
    app = setup.app;
    prisma = setup.prisma;
    tokenService = setup.tokenService;
    passwordService = setup.passwordService;

    await cleanupTestData(prisma, testPhones);

    const rolesService = app.get(RolesService);
    const adminRoleId = rolesService.getIdByCode(ROLE_CODES.ADMIN);
    const adminHash = await passwordService.hashPassword('AdminPass123');
    await prisma.user.create({
      data: {
        phone: '+919888111099',
        passwordHash: adminHash,
        roleId: adminRoleId,
        status: UserStatus.ACTIVE,
      },
    });
  });

  afterAll(async () => {
    if (prisma) {
      await cleanupTestData(prisma, testPhones);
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

  it('registers with both files -> PENDING_REVIEW, rejects duplicates & invalid files, and supports admin approve', async () => {
    // 1. Spoofed .txt renamed to .pdf -> 415
    const spoofRes = await request(app.getHttpServer())
      .post('/api/v1/shopkeeper/auth/register')
      .field('ownerName', 'Ramesh Gupta')
      .field('phone', '9888111001')
      .field('password', 'ShopPass123')
      .field('shopName', 'Gupta Kirana')
      .field('addressLine', '12 MG Road')
      .field('city', 'Bengaluru')
      .field('state', 'Karnataka')
      .field('pincode', '560038')
      .field('shopActLicenceNumber', 'KA/BLR/2026/001')
      .field('fssaiNumber', '11112222333301')
      .field('fssaiExpiryDate', '2029-12-31')
      .attach('shopActDocument', SAMPLE_TXT_AS_PDF, 'fake.pdf')
      .expect(415);

    expect(spoofRes.body).toMatchObject({
      error: { code: 'UNSUPPORTED_FILE_TYPE' },
    });

    // 2. Oversize file (>5 MB) -> 413
    const hugeBuffer = Buffer.alloc(MAX_FILE_SIZE_BYTES + 10, 0x25);
    const hugeRes = await request(app.getHttpServer())
      .post('/api/v1/shopkeeper/auth/register')
      .field('ownerName', 'Ramesh Gupta')
      .field('phone', '9888111001')
      .field('password', 'ShopPass123')
      .field('shopName', 'Gupta Kirana')
      .field('addressLine', '12 MG Road')
      .field('city', 'Bengaluru')
      .field('state', 'Karnataka')
      .field('pincode', '560038')
      .field('shopActLicenceNumber', 'KA/BLR/2026/001')
      .field('fssaiNumber', '11112222333301')
      .field('fssaiExpiryDate', '2029-12-31')
      .attach('shopActDocument', hugeBuffer, 'huge.pdf')
      .expect(413);

    expect(hugeRes.body).toMatchObject({
      error: { code: 'FILE_TOO_LARGE' },
    });

    // 3. Valid registration with both PDFs -> 201 PENDING_REVIEW
    const regRes = await request(app.getHttpServer())
      .post('/api/v1/shopkeeper/auth/register')
      .field('ownerName', 'Ramesh Gupta')
      .field('phone', '9888111001')
      .field('password', 'ShopPass123')
      .field('shopName', 'Gupta Kirana')
      .field('addressLine', '12 MG Road')
      .field('city', 'Bengaluru')
      .field('state', 'Karnataka')
      .field('pincode', '560038')
      .field('shopActLicenceNumber', 'KA/BLR/2026/001')
      .field('shopActExpiryDate', '2029-12-31')
      .field('fssaiNumber', '11112222333301')
      .field('fssaiExpiryDate', '2029-12-31')
      .attach('shopActDocument', SAMPLE_PDF, 'shop-act.pdf')
      .attach('fssaiDocument', SAMPLE_PDF, 'fssai.pdf')
      .expect(201);

    expect(regRes.body).toMatchObject({
      data: {
        message: 'Registered. Please log in.',
        shopStatus: ShopStatus.PENDING_REVIEW,
      },
    });

    // 4. Duplicate phone -> 409
    const dupPhoneRes = await request(app.getHttpServer())
      .post('/api/v1/shopkeeper/auth/register')
      .field('ownerName', 'Other')
      .field('phone', '9888111001')
      .field('password', 'ShopPass123')
      .field('shopName', 'Other Kirana')
      .field('addressLine', '14 MG Road')
      .field('city', 'Bengaluru')
      .field('state', 'Karnataka')
      .field('pincode', '560038')
      .field('shopActLicenceNumber', 'KA/BLR/2026/999')
      .field('fssaiNumber', '11112222333399')
      .field('fssaiExpiryDate', '2029-12-31')
      .expect(409);
    expect(dupPhoneRes.body).toMatchObject({ error: { code: 'PHONE_ALREADY_REGISTERED' } });

    // 5. Duplicate FSSAI -> 409
    const dupFssaiRes = await request(app.getHttpServer())
      .post('/api/v1/shopkeeper/auth/register')
      .field('ownerName', 'Other')
      .field('phone', '9888111003')
      .field('password', 'ShopPass123')
      .field('shopName', 'Other Kirana')
      .field('addressLine', '14 MG Road')
      .field('city', 'Bengaluru')
      .field('state', 'Karnataka')
      .field('pincode', '560038')
      .field('shopActLicenceNumber', 'KA/BLR/2026/999')
      .field('fssaiNumber', '11112222333301')
      .field('fssaiExpiryDate', '2029-12-31')
      .expect(409);
    expect(dupFssaiRes.body).toMatchObject({ error: { code: 'FSSAI_ALREADY_REGISTERED' } });

    // 6. Duplicate Shop Act in same state -> 409
    const dupActRes = await request(app.getHttpServer())
      .post('/api/v1/shopkeeper/auth/register')
      .field('ownerName', 'Other')
      .field('phone', '9888111003')
      .field('password', 'ShopPass123')
      .field('shopName', 'Other Kirana')
      .field('addressLine', '14 MG Road')
      .field('city', 'Bengaluru')
      .field('state', 'Karnataka')
      .field('pincode', '560038')
      .field('shopActLicenceNumber', 'KA/BLR/2026/001')
      .field('fssaiNumber', '11112222333399')
      .field('fssaiExpiryDate', '2029-12-31')
      .expect(409);
    expect(dupActRes.body).toMatchObject({ error: { code: 'SHOP_ACT_ALREADY_REGISTERED' } });

    // 7. Shopkeeper login works while PENDING_REVIEW
    const shopLoginRes = await request(app.getHttpServer())
      .post('/api/v1/shopkeeper/auth/login')
      .send({ phone: '9888111001', password: 'ShopPass123' })
      .expect(200);

    const shopLoginData = (
      shopLoginRes.body as {
        data: { accessToken: string; shop: { id: string; status: ShopStatus } };
      }
    ).data;
    expect(shopLoginData.shop.status).toBe(ShopStatus.PENDING_REVIEW);
    const shopId = shopLoginData.shop.id;
    createdShopIds.push(shopId);

    // 8. Cross-role access checks: customer & shopkeeper get 403 on admin routes
    const customerToken = await tokenService.signAccessToken(
      '00000000-0000-0000-0000-000000000088',
      ROLE_CODES.CUSTOMER,
    );
    await request(app.getHttpServer())
      .get('/api/v1/admin/shops')
      .set('Authorization', `Bearer ${customerToken.accessToken}`)
      .expect(403);
    await request(app.getHttpServer())
      .get('/api/v1/admin/shops')
      .set('Authorization', `Bearer ${shopLoginData.accessToken}`)
      .expect(403);

    // 9. Admin login, list pending, view detail, download document
    const adminLoginRes = await request(app.getHttpServer())
      .post('/api/v1/admin/auth/login')
      .send({ phone: '9888111099', password: 'AdminPass123' })
      .expect(200);

    const adminToken = (adminLoginRes.body as { data: { accessToken: string } }).data.accessToken;

    // Admin token gets 403 on shopkeeper routes
    await request(app.getHttpServer())
      .get('/api/v1/shopkeeper/shop/me')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(403);

    const listRes = await request(app.getHttpServer())
      .get('/api/v1/admin/shops?status=PENDING_REVIEW&search=Gupta')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(
      (listRes.body as { data: { items: Array<{ id: string }> } }).data.items.some(
        (s) => s.id === shopId,
      ),
    ).toBe(true);

    const detailRes = await request(app.getHttpServer())
      .get(`/api/v1/admin/shops/${shopId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    const docId = (detailRes.body as { data: { documents: Array<{ id: string }> } }).data
      .documents[0].id;

    const downloadRes = await request(app.getHttpServer())
      .get(`/api/v1/admin/shops/${shopId}/documents/${docId}/file`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(downloadRes.headers['x-content-type-options']).toBe('nosniff');
    expect(downloadRes.headers['content-type']).toContain('application/pdf');

    // 10. Approve requires both flags -> 400 if one is false
    await request(app.getHttpServer())
      .post(`/api/v1/admin/shops/${shopId}/approve`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ shopActVerified: true, fssaiVerified: false })
      .expect(400);

    // 11. Approve succeeds -> APPROVED
    const approveRes = await request(app.getHttpServer())
      .post(`/api/v1/admin/shops/${shopId}/approve`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ shopActVerified: true, fssaiVerified: true, note: 'All valid' })
      .expect(200);
    expect(approveRes.body).toMatchObject({
      data: { status: ShopStatus.APPROVED },
    });

    // 12. Owner cannot upload after approval -> 409 SHOP_LOCKED
    const lockedRes = await request(app.getHttpServer())
      .put(`/api/v1/shopkeeper/shop/documents/${ShopDocumentType.FSSAI_LICENCE}`)
      .set('Authorization', `Bearer ${shopLoginData.accessToken}`)
      .attach('file', SAMPLE_PDF, 'new.pdf')
      .expect(409);
    expect(lockedRes.body).toMatchObject({
      error: { code: 'SHOP_LOCKED' },
    });
  });

  it('registers without files -> PENDING_DOCUMENTS, uploads missing docs, rejects and resubmits', async () => {
    const regRes = await request(app.getHttpServer())
      .post('/api/v1/shopkeeper/auth/register')
      .field('ownerName', 'Sita Verma')
      .field('phone', '9888111002')
      .field('password', 'ShopPass123')
      .field('shopName', 'Verma Mart')
      .field('addressLine', '45 Park Street')
      .field('city', 'Pune')
      .field('state', 'Maharashtra')
      .field('pincode', '411001')
      .field('shopActLicenceNumber', 'MH/PUNE/2026/002')
      .field('fssaiNumber', '22223333444402')
      .field('fssaiExpiryDate', '2029-12-31')
      .expect(201);

    expect(regRes.body).toMatchObject({
      data: { shopStatus: ShopStatus.PENDING_DOCUMENTS },
    });

    const loginRes = await request(app.getHttpServer())
      .post('/api/v1/shopkeeper/auth/login')
      .send({ phone: '9888111002', password: 'ShopPass123' })
      .expect(200);

    const loginData = (
      loginRes.body as {
        data: { accessToken: string; shop: { id: string; status: ShopStatus } };
      }
    ).data;
    const shopId = loginData.shop.id;
    createdShopIds.push(shopId);

    // Upload first doc -> still PENDING_DOCUMENTS
    const up1 = await request(app.getHttpServer())
      .put(`/api/v1/shopkeeper/shop/documents/${ShopDocumentType.SHOP_ACT_LICENCE}`)
      .set('Authorization', `Bearer ${loginData.accessToken}`)
      .attach('file', SAMPLE_PDF, 'act.pdf')
      .expect(200);
    expect(up1.body).toMatchObject({
      data: { status: ShopStatus.PENDING_DOCUMENTS },
    });

    // Upload second doc -> transitions to PENDING_REVIEW
    const up2 = await request(app.getHttpServer())
      .put(`/api/v1/shopkeeper/shop/documents/${ShopDocumentType.FSSAI_LICENCE}`)
      .set('Authorization', `Bearer ${loginData.accessToken}`)
      .attach('file', SAMPLE_PDF, 'fssai.pdf')
      .expect(200);
    expect(up2.body).toMatchObject({
      data: { status: ShopStatus.PENDING_REVIEW },
    });

    // Admin login & reject
    const adminLoginRes = await request(app.getHttpServer())
      .post('/api/v1/admin/auth/login')
      .send({ phone: '9888111099', password: 'AdminPass123' })
      .expect(200);
    const adminToken = (adminLoginRes.body as { data: { accessToken: string } }).data.accessToken;

    // Reject without valid reason -> 400
    await request(app.getHttpServer())
      .post(`/api/v1/admin/shops/${shopId}/reject`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ reason: 'short' })
      .expect(400);

    const rejectRes = await request(app.getHttpServer())
      .post(`/api/v1/admin/shops/${shopId}/reject`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ reason: 'FSSAI licence scan is illegible, please re-upload.' })
      .expect(200);
    expect(rejectRes.body).toMatchObject({
      data: {
        status: ShopStatus.REJECTED,
        rejectionReason: 'FSSAI licence scan is illegible, please re-upload.',
      },
    });

    // Owner replaces document while REJECTED (stays REJECTED) and downloads own file
    const replaceRes = await request(app.getHttpServer())
      .put(`/api/v1/shopkeeper/shop/documents/${ShopDocumentType.FSSAI_LICENCE}`)
      .set('Authorization', `Bearer ${loginData.accessToken}`)
      .attach('file', SAMPLE_PDF, 'fssai-clear.pdf')
      .expect(200);
    expect(replaceRes.body).toMatchObject({
      data: { status: ShopStatus.REJECTED },
    });

    await request(app.getHttpServer())
      .get(`/api/v1/shopkeeper/shop/documents/${ShopDocumentType.FSSAI_LICENCE}/file`)
      .set('Authorization', `Bearer ${loginData.accessToken}`)
      .expect(200);

    // Owner resubmits -> PENDING_REVIEW, rejectionReason cleared
    const resubmitRes = await request(app.getHttpServer())
      .post('/api/v1/shopkeeper/shop/resubmit')
      .set('Authorization', `Bearer ${loginData.accessToken}`)
      .expect(200);
    expect(resubmitRes.body).toMatchObject({
      data: {
        status: ShopStatus.PENDING_REVIEW,
        rejectionReason: null,
      },
    });
  });
});
