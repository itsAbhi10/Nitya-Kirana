import { INestApplication, ValidationPipe, VersioningType } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { PackSizeUnit, ProductStatus, ShopStatus, UserStatus } from '@prisma/client';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import request, { Response as SupertestResponse } from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from '../src/app.module';
import { applyRequestId } from '../src/common/middleware/request-id.middleware';
import { PasswordService } from '../src/core/auth/password.service';
import { TokenService } from '../src/core/auth/token.service';
import { ROLE_CODES } from '../src/core/roles/role.constants';
import { RolesService } from '../src/core/roles/roles.service';
import { PrismaService } from '../src/prisma/prisma.service';

interface ApiEnvelope<T = Record<string, unknown>> {
  data: T;
  error: { code: string; message: string };
}

function getBody<T = Record<string, unknown>>(res: SupertestResponse): ApiEnvelope<T> {
  return res.body as ApiEnvelope<T>;
}

describe('Customer Browsing (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let tokenService: TokenService;
  let passwordService: PasswordService;
  let rolesService: RolesService;

  const testPhones = [
    '+919777333001', // approved shop
    '+919777333002', // pending shop
    '+919777333003', // suspended shop
    '+919777333099', // customer
  ];

  let customerToken: string;
  let shopToken: string;
  let approvedShopId: string;
  let pendingShopId: string;
  let suspendedShopId: string;
  let categoryId: string;
  let listedProductId: string;
  let hiddenProductId: string;

  beforeAll(async () => {
    const envPath = resolve(process.cwd(), '.env');
    if (existsSync(envPath)) {
      process.loadEnvFile(envPath);
    }

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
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
    tokenService = app.get(TokenService);
    passwordService = app.get(PasswordService);
    rolesService = app.get(RolesService);

    await prisma.user.deleteMany({ where: { phone: { in: testPhones } } });
    await prisma.product.deleteMany({ where: { code: { startsWith: 'CBROWSE' } } });
    await prisma.category.deleteMany({ where: { code: 'CBROWSE_CAT' } });

    const passwordHash = await passwordService.hashPassword('TestPass123');
    const custRoleId = rolesService.getIdByCode(ROLE_CODES.CUSTOMER);
    const shopRoleId = rolesService.getIdByCode(ROLE_CODES.SHOPKEEPER);

    const cust = await prisma.user.create({
      data: {
        phone: testPhones[3],
        passwordHash,
        roleId: custRoleId,
        status: UserStatus.ACTIVE,
        customerProfile: { create: { fullName: 'Browse Customer' } },
      },
    });
    customerToken = (await tokenService.signAccessToken(cust.id, ROLE_CODES.CUSTOMER)).accessToken;

    const createShopUser = async (
      phone: string,
      name: string,
      status: ShopStatus,
      fssai: string,
      act: string,
    ) => {
      const u = await prisma.user.create({
        data: {
          phone,
          passwordHash,
          roleId: shopRoleId,
          status: UserStatus.ACTIVE,
          shopkeeperProfile: { create: { ownerName: name } },
          ownedShop: {
            create: {
              name,
              addressLine: '100 Bazaar Street',
              city: 'Bengaluru',
              state: 'Karnataka',
              pincode: '560099',
              shopActLicenceNumber: act,
              fssaiNumber: fssai,
              fssaiExpiryDate: new Date('2029-12-31'),
              status,
            },
          },
        },
      });
      const shop = await prisma.shop.findUniqueOrThrow({ where: { ownerUserId: u.id } });
      return { userId: u.id, shopId: shop.id };
    };

    const s1 = await createShopUser(
      testPhones[0],
      'CBrowse Approved Kirana',
      ShopStatus.APPROVED,
      '88110011001101',
      'CB/ACT/1',
    );
    approvedShopId = s1.shopId;
    shopToken = (await tokenService.signAccessToken(s1.userId, ROLE_CODES.SHOPKEEPER)).accessToken;

    pendingShopId = (
      await createShopUser(
        testPhones[1],
        'CBrowse Pending Kirana',
        ShopStatus.PENDING_REVIEW,
        '88110011001102',
        'CB/ACT/2',
      )
    ).shopId;

    suspendedShopId = (
      await createShopUser(
        testPhones[2],
        'CBrowse Suspended Kirana',
        ShopStatus.SUSPENDED,
        '88110011001103',
        'CB/ACT/3',
      )
    ).shopId;

    const cat = await prisma.category.create({
      data: { code: 'CBROWSE_CAT', name: 'CBrowse Staples', sortOrder: 1, isActive: true },
    });
    categoryId = cat.id;

    const pListed = await prisma.product.create({
      data: {
        code: 'CBROWSE1',
        name: 'CBrowse Organic Atta',
        brand: 'OrganicFarm',
        categoryId,
        packSizeValue: '5.000',
        packSizeUnit: PackSizeUnit.KG,
        status: ProductStatus.ACTIVE,
      },
    });
    listedProductId = pListed.id;

    const pHidden = await prisma.product.create({
      data: {
        code: 'CBROWSE2',
        name: 'CBrowse Secret Atta',
        brand: 'OrganicFarm',
        categoryId,
        packSizeValue: '1.000',
        packSizeUnit: PackSizeUnit.KG,
        status: ProductStatus.ACTIVE,
      },
    });
    hiddenProductId = pHidden.id;

    await prisma.shopItem.createMany({
      data: [
        {
          shopId: approvedShopId,
          productId: listedProductId,
          pricePaise: 25000,
          mrpPaise: 28000,
          isListed: true,
        },
        {
          shopId: approvedShopId,
          productId: hiddenProductId,
          pricePaise: 6000,
          mrpPaise: 7000,
          isListed: false,
        },
        {
          shopId: pendingShopId,
          productId: listedProductId,
          pricePaise: 24000,
          mrpPaise: 28000,
          isListed: true,
        },
      ],
    });
  });

  afterAll(async () => {
    await prisma.shopItem.deleteMany({
      where: { shopId: { in: [approvedShopId, pendingShopId, suspendedShopId] } },
    });
    await prisma.product.deleteMany({ where: { code: { startsWith: 'CBROWSE' } } });
    await prisma.category.deleteMany({ where: { code: 'CBROWSE_CAT' } });
    await prisma.user.deleteMany({ where: { phone: { in: testPhones } } });
    await app.close();
  });

  it('validates pincode format and enforces customer role', async () => {
    await request(app.getHttpServer())
      .get('/api/v1/customer/shops?pincode=012345')
      .set('Authorization', `Bearer ${customerToken}`)
      .expect(400);

    await request(app.getHttpServer())
      .get('/api/v1/customer/shops?pincode=560099')
      .set('Authorization', `Bearer ${shopToken}`)
      .expect(403);
  });

  it('lists only approved shops for pincode and strips sensitive licence fields', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/v1/customer/shops?pincode=560099')
      .set('Authorization', `Bearer ${customerToken}`)
      .expect(200);

    const items = getBody<{ items: Record<string, unknown>[] }>(res).data.items;
    expect(items.length).toBe(1);
    expect(items[0].id).toBe(approvedShopId);
    expect(items[0].listedItemCount).toBe(1);
    expect(items[0].fssaiNumber).toBeUndefined();
    expect(items[0].shopActLicenceNumber).toBeUndefined();

    await request(app.getHttpServer())
      .get(`/api/v1/customer/shops/${pendingShopId}`)
      .set('Authorization', `Bearer ${customerToken}`)
      .expect(404);

    await request(app.getHttpServer())
      .get(`/api/v1/customer/shops/${suspendedShopId}`)
      .set('Authorization', `Bearer ${customerToken}`)
      .expect(404);
  });

  it('shows shop detail categories and only listed items in shop & cross-shop search', async () => {
    const detail = await request(app.getHttpServer())
      .get(`/api/v1/customer/shops/${approvedShopId}`)
      .set('Authorization', `Bearer ${customerToken}`)
      .expect(200);
    const detailData = getBody<{ categories: { id: string; itemCount: number }[] }>(detail).data;
    expect(detailData.categories).toEqual([
      { id: categoryId, name: 'CBrowse Staples', itemCount: 1 },
    ]);

    const itemsRes = await request(app.getHttpServer())
      .get(`/api/v1/customer/shops/${approvedShopId}/items`)
      .set('Authorization', `Bearer ${customerToken}`)
      .expect(200);
    const shopItems = getBody<{ items: { productId: string; packLabel: string }[] }>(itemsRes).data
      .items;
    expect(shopItems).toHaveLength(1);
    expect(shopItems[0].productId).toBe(listedProductId);
    expect(shopItems[0].packLabel).toBe('5 kg');

    const searchRes = await request(app.getHttpServer())
      .get('/api/v1/customer/search?pincode=560099&q=CBrowse')
      .set('Authorization', `Bearer ${customerToken}`)
      .expect(200);
    const searchItems = getBody<{ items: { productId: string; shopId: string }[] }>(searchRes).data
      .items;
    expect(searchItems).toHaveLength(1);
    expect(searchItems[0].productId).toBe(listedProductId);
    expect(searchItems[0].shopId).toBe(approvedShopId);
  });
});
