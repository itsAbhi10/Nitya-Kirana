import { INestApplication, ValidationPipe, VersioningType } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { PackSizeUnit, ProductSource, ShopStatus, UserStatus } from '@prisma/client';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import sharp from 'sharp';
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

describe('Catalogue & Media (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let tokenService: TokenService;
  let passwordService: PasswordService;
  let rolesService: RolesService;

  const testPhones = [
    '+919666222001', // approved shop 1
    '+919666222002', // approved shop 2
    '+919666222003', // pending shop 3
    '+919666222098', // customer
    '+919666222099', // admin
  ];

  let adminToken: string;
  let customerToken: string;
  let shop1Token: string;
  let shop2Token: string;
  let shop3PendingToken: string;

  let shop1Id: string;
  const createdCategoryIds: string[] = [];
  const createdProductIds: string[] = [];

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
    await prisma.product.deleteMany({ where: { code: { startsWith: 'E2EP' } } });
    await prisma.category.deleteMany({
      where: {
        OR: [{ code: { startsWith: 'E2ECAT' } }, { name: { startsWith: 'E2E Cat' } }],
      },
    });

    const passwordHash = await passwordService.hashPassword('TestPass123');
    const adminRoleId = rolesService.getIdByCode(ROLE_CODES.ADMIN);
    const shopRoleId = rolesService.getIdByCode(ROLE_CODES.SHOPKEEPER);
    const customerRoleId = rolesService.getIdByCode(ROLE_CODES.CUSTOMER);

    const adminUser = await prisma.user.create({
      data: { phone: testPhones[4], passwordHash, roleId: adminRoleId, status: UserStatus.ACTIVE },
    });
    adminToken = (await tokenService.signAccessToken(adminUser.id, ROLE_CODES.ADMIN)).accessToken;

    const custUser = await prisma.user.create({
      data: {
        phone: testPhones[3],
        passwordHash,
        roleId: customerRoleId,
        status: UserStatus.ACTIVE,
        customerProfile: { create: { fullName: 'E2E Customer' } },
      },
    });
    customerToken = (await tokenService.signAccessToken(custUser.id, ROLE_CODES.CUSTOMER))
      .accessToken;

    const s1 = await prisma.user.create({
      data: {
        phone: testPhones[0],
        passwordHash,
        roleId: shopRoleId,
        status: UserStatus.ACTIVE,
        shopkeeperProfile: { create: { ownerName: 'Shop One' } },
        ownedShop: {
          create: {
            name: 'E2E Shop 1',
            addressLine: '1 Road',
            city: 'Bengaluru',
            state: 'Karnataka',
            pincode: '560001',
            shopActLicenceNumber: 'E2E/ACT/1',
            fssaiNumber: '99110011001101',
            fssaiExpiryDate: new Date('2029-12-31'),
            status: ShopStatus.APPROVED,
          },
        },
      },
    });
    const shop1 = await prisma.shop.findUniqueOrThrow({ where: { ownerUserId: s1.id } });
    shop1Id = shop1.id;
    shop1Token = (await tokenService.signAccessToken(s1.id, ROLE_CODES.SHOPKEEPER)).accessToken;

    const s2 = await prisma.user.create({
      data: {
        phone: testPhones[1],
        passwordHash,
        roleId: shopRoleId,
        status: UserStatus.ACTIVE,
        shopkeeperProfile: { create: { ownerName: 'Shop Two' } },
        ownedShop: {
          create: {
            name: 'E2E Shop 2',
            addressLine: '2 Road',
            city: 'Bengaluru',
            state: 'Karnataka',
            pincode: '560002',
            shopActLicenceNumber: 'E2E/ACT/2',
            fssaiNumber: '99110011001102',
            fssaiExpiryDate: new Date('2029-12-31'),
            status: ShopStatus.APPROVED,
          },
        },
      },
    });
    shop2Token = (await tokenService.signAccessToken(s2.id, ROLE_CODES.SHOPKEEPER)).accessToken;

    const s3 = await prisma.user.create({
      data: {
        phone: testPhones[2],
        passwordHash,
        roleId: shopRoleId,
        status: UserStatus.ACTIVE,
        shopkeeperProfile: { create: { ownerName: 'Shop Three' } },
        ownedShop: {
          create: {
            name: 'E2E Shop 3 Pending',
            addressLine: '3 Road',
            city: 'Bengaluru',
            state: 'Karnataka',
            pincode: '560003',
            shopActLicenceNumber: 'E2E/ACT/3',
            fssaiNumber: '99110011001103',
            fssaiExpiryDate: new Date('2029-12-31'),
            status: ShopStatus.PENDING_REVIEW,
          },
        },
      },
    });
    shop3PendingToken = (await tokenService.signAccessToken(s3.id, ROLE_CODES.SHOPKEEPER))
      .accessToken;
  });

  afterAll(async () => {
    await prisma.shopItem.deleteMany({
      where: { shopId: shop1Id },
    });
    await prisma.product.deleteMany({
      where: {
        OR: [{ id: { in: createdProductIds } }, { code: { startsWith: 'E2EP' } }],
      },
    });
    await prisma.category.deleteMany({
      where: {
        OR: [
          { id: { in: createdCategoryIds } },
          { code: { startsWith: 'E2ECAT' } },
          { name: { startsWith: 'E2E Cat' } },
        ],
      },
    });
    await prisma.user.deleteMany({ where: { phone: { in: testPhones } } });
    await app.close();
  });

  it('enforces token role isolation and ApprovedShopGuard', async () => {
    await request(app.getHttpServer())
      .get('/api/v1/admin/catalogue/categories')
      .set('Authorization', `Bearer ${shop1Token}`)
      .expect(403);

    await request(app.getHttpServer())
      .get('/api/v1/shopkeeper/catalogue/categories')
      .set('Authorization', `Bearer ${customerToken}`)
      .expect(403);

    await request(app.getHttpServer())
      .get('/api/v1/shopkeeper/catalogue/categories')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(403);

    const pendingRes = await request(app.getHttpServer())
      .get('/api/v1/shopkeeper/catalogue/products')
      .set('Authorization', `Bearer ${shop3PendingToken}`)
      .expect(403);
    expect(getBody(pendingRes).error.code).toBe('SHOP_NOT_APPROVED');
  });

  it('creates categories (max depth 2), deactivates category, and hides from shopkeepers', async () => {
    const top = await request(app.getHttpServer())
      .post('/api/v1/admin/catalogue/categories')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'E2E Cat Parent', code: 'E2ECAT1', sortOrder: 1 })
      .expect(201);
    const parentId = getBody<{ id: string }>(top).data.id;
    createdCategoryIds.push(parentId);

    const sub = await request(app.getHttpServer())
      .post('/api/v1/admin/catalogue/categories')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'E2E Cat Sub', code: 'E2ECAT2', parentId, sortOrder: 1 })
      .expect(201);
    const subId = getBody<{ id: string }>(sub).data.id;
    createdCategoryIds.unshift(subId);

    const depth3 = await request(app.getHttpServer())
      .post('/api/v1/admin/catalogue/categories')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'E2E Cat SubSub', parentId: subId })
      .expect(409);
    expect(getBody(depth3).error.code).toBe('CATEGORY_DEPTH_EXCEEDED');

    await request(app.getHttpServer())
      .patch(`/api/v1/admin/catalogue/categories/${subId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ isActive: false })
      .expect(200);

    const shopTree = await request(app.getHttpServer())
      .get('/api/v1/shopkeeper/catalogue/categories')
      .set('Authorization', `Bearer ${shop1Token}`)
      .expect(200);
    const treeData = getBody<{ id: string; children: { id: string }[] }[]>(shopTree).data;
    const parentNode = treeData.find((c) => c.id === parentId);
    expect(parentNode).toBeDefined();
    expect(parentNode?.children.some((c) => c.id === subId)).toBe(false);

    await request(app.getHttpServer())
      .patch(`/api/v1/admin/catalogue/categories/${subId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ isActive: true })
      .expect(200);
  });

  it('imports products CSV (dryRun, real run, idempotent rerun, error rejection, tax rules)', async () => {
    const badCsv = [
      'code,name,category,subcategory,brand,description,pack_quantity,pack_unit,diet_type,sold_loose_candidate,reference_mrp_paise,barcode,hsn_code,gst_rate_percent',
      'E2EP901,Bad Unit Item,E2E Cat Parent,E2E Cat Sub,BrandX,,1,box,VEG,FALSE,1000,123,1101,5',
      'E2EP901,Duplicate Code Item,E2E Cat Parent,E2E Cat Sub,BrandX,,1,kg,VEG,FALSE,1000,8901234567899,1101,5',
    ].join('\n');

    const badRes = await request(app.getHttpServer())
      .post('/api/v1/admin/catalogue/products/import?dryRun=false')
      .set('Authorization', `Bearer ${adminToken}`)
      .attach('file', Buffer.from(badCsv, 'utf8'), 'bad.csv')
      .expect(200);
    const badData = getBody<{ errors: unknown[]; created: number }>(badRes).data;
    expect(badData.errors.length).toBeGreaterThanOrEqual(3);
    expect(badData.created).toBe(0);

    const goodCsv = [
      'code,name,category,subcategory,brand,description,pack_quantity,pack_unit,diet_type,sold_loose_candidate,reference_mrp_paise,barcode,hsn_code,gst_rate_percent',
      'E2EP001,E2E Chakki Atta,E2E Cat Parent,E2E Cat Sub,Aashirvaad,Whole wheat,5,kg,VEG,FALSE,28000,8909990000001,11010000,5',
      'E2EP002,E2E Toor Dal,E2E Cat Parent,E2E Cat Sub,Tata Sampann,Unpolished,1,kg,VEG,FALSE,16500,8909990000002,07139010,0',
      'E2EP003,E2E Mustard Oil,E2E Cat Parent,E2E Cat Sub,Fortune,Kachi ghani,1,l,VEG,FALSE,18500,,,',
    ].join('\n');

    const dry = await request(app.getHttpServer())
      .post('/api/v1/admin/catalogue/products/import?dryRun=true')
      .set('Authorization', `Bearer ${adminToken}`)
      .attach('file', Buffer.from(goodCsv, 'utf8'), 'good.csv')
      .expect(200);
    const dryData = getBody<{ dryRun: boolean; created: number }>(dry).data;
    expect(dryData.dryRun).toBe(true);
    expect(dryData.created).toBe(3);

    const beforeReal = await prisma.product.count({ where: { code: { startsWith: 'E2EP' } } });
    expect(beforeReal).toBe(0);

    const real1 = await request(app.getHttpServer())
      .post('/api/v1/admin/catalogue/products/import?dryRun=false')
      .set('Authorization', `Bearer ${adminToken}`)
      .attach('file', Buffer.from(goodCsv, 'utf8'), 'good.csv')
      .expect(200);
    expect(getBody<{ created: number }>(real1).data.created).toBe(3);

    const real2 = await request(app.getHttpServer())
      .post('/api/v1/admin/catalogue/products/import?dryRun=false')
      .set('Authorization', `Bearer ${adminToken}`)
      .attach('file', Buffer.from(goodCsv, 'utf8'), 'good.csv')
      .expect(200);
    const real2Data = getBody<{ created: number; unchanged: number }>(real2).data;
    expect(real2Data.created).toBe(0);
    expect(real2Data.unchanged).toBe(3);

    const p1 = await prisma.product.findUniqueOrThrow({ where: { code: 'E2EP001' } });
    const p3 = await prisma.product.findUniqueOrThrow({ where: { code: 'E2EP003' } });

    await request(app.getHttpServer())
      .post(`/api/v1/admin/catalogue/products/${p3.id}/verify-tax`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(409);

    const verified = await request(app.getHttpServer())
      .post(`/api/v1/admin/catalogue/products/${p1.id}/verify-tax`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(getBody<{ taxVerified: boolean }>(verified).data.taxVerified).toBe(true);

    const blankTaxCsv = [
      'code,name,category,subcategory,brand,description,pack_quantity,pack_unit,diet_type,sold_loose_candidate,reference_mrp_paise,barcode,hsn_code,gst_rate_percent',
      'E2EP001,E2E Chakki Atta,E2E Cat Parent,E2E Cat Sub,Aashirvaad,Whole wheat,5,kg,VEG,FALSE,28000,,,',
    ].join('\n');
    await request(app.getHttpServer())
      .post('/api/v1/admin/catalogue/products/import?dryRun=false')
      .set('Authorization', `Bearer ${adminToken}`)
      .attach('file', Buffer.from(blankTaxCsv, 'utf8'), 'blank-tax.csv')
      .expect(200);
    const p1AfterBlank = await prisma.product.findUniqueOrThrow({ where: { id: p1.id } });
    expect(p1AfterBlank.hsnCode).toBe('11010000');
    expect(p1AfterBlank.taxVerified).toBe(true);

    const updatedGst = await request(app.getHttpServer())
      .patch(`/api/v1/admin/catalogue/products/${p1.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ gstRatePercent: 12 })
      .expect(200);
    expect(getBody<{ taxVerified: boolean }>(updatedGst).data.taxVerified).toBe(false);
  });

  it('uploads product image, serves WebP publicly with cache headers, and rejects bad images', async () => {
    const p1 = await prisma.product.findUniqueOrThrow({ where: { code: 'E2EP001' } });

    await request(app.getHttpServer())
      .put(`/api/v1/admin/catalogue/products/${p1.id}/image`)
      .set('Authorization', `Bearer ${adminToken}`)
      .attach('file', Buffer.from([0x4d, 0x5a, 0x90, 0x00]), 'fake.png')
      .expect(415);

    const pngBuffer = await sharp({
      create: { width: 1000, height: 500, channels: 3, background: { r: 10, g: 120, b: 60 } },
    })
      .png()
      .toBuffer();

    const upload = await request(app.getHttpServer())
      .put(`/api/v1/admin/catalogue/products/${p1.id}/image`)
      .set('Authorization', `Bearer ${adminToken}`)
      .attach('file', pngBuffer, 'atta.png')
      .expect(200);

    const imageUrls = getBody<{ imageUrls: { thumb: string; medium: string } }>(upload).data
      .imageUrls;
    expect(imageUrls.thumb).toContain(`/media/products/${p1.id}/thumb?v=1`);
    expect(imageUrls.medium).toContain(`/media/products/${p1.id}/medium?v=1`);

    const mediaRes = await request(app.getHttpServer()).get(imageUrls.thumb).expect(200);
    expect(mediaRes.headers['content-type']).toBe('image/webp');
    expect(mediaRes.headers['cache-control']).toBe('public, max-age=31536000, immutable');
    expect(mediaRes.headers['x-content-type-options']).toBe('nosniff');
    expect(mediaRes.headers.etag).toBeDefined();
  });

  it('supports shop items, bulk add, price<=MRP, hiding, custom products, and DB CHECKs', async () => {
    const [p1, p2, p3] = await Promise.all([
      prisma.product.findUniqueOrThrow({ where: { code: 'E2EP001' } }),
      prisma.product.findUniqueOrThrow({ where: { code: 'E2EP002' } }),
      prisma.product.findUniqueOrThrow({ where: { code: 'E2EP003' } }),
    ]);
    const subCat = await prisma.category.findFirstOrThrow({ where: { code: 'E2ECAT2' } });

    const badPrice = await request(app.getHttpServer())
      .post('/api/v1/shopkeeper/shop/items')
      .set('Authorization', `Bearer ${shop1Token}`)
      .send({ productId: p1.id, pricePaise: 29000, mrpPaise: 28000 })
      .expect(422);
    expect(getBody(badPrice).error.code).toBe('PRICE_ABOVE_MRP');

    const item1 = await request(app.getHttpServer())
      .post('/api/v1/shopkeeper/shop/items')
      .set('Authorization', `Bearer ${shop1Token}`)
      .send({ productId: p1.id, pricePaise: 26500, mrpPaise: 28000 })
      .expect(201);
    const item1Id = getBody<{ id: string }>(item1).data.id;

    const dupItem = await request(app.getHttpServer())
      .post('/api/v1/shopkeeper/shop/items')
      .set('Authorization', `Bearer ${shop1Token}`)
      .send({ productId: p1.id, pricePaise: 26000, mrpPaise: 28000 })
      .expect(409);
    expect(getBody(dupItem).error.code).toBe('ITEM_ALREADY_ADDED');

    const bulk = await request(app.getHttpServer())
      .post('/api/v1/shopkeeper/shop/items/bulk')
      .set('Authorization', `Bearer ${shop1Token}`)
      .send({
        items: [
          { productId: p2.id, pricePaise: 15500, mrpPaise: 16500 },
          { productId: p3.id, pricePaise: 17500, mrpPaise: 18500 },
        ],
      })
      .expect(201);
    expect(getBody<{ createdCount: number }>(bulk).data.createdCount).toBe(2);

    await request(app.getHttpServer())
      .patch(`/api/v1/shopkeeper/shop/items/${item1Id}`)
      .set('Authorization', `Bearer ${shop2Token}`)
      .send({ isListed: false })
      .expect(404);

    const hidden = await request(app.getHttpServer())
      .patch(`/api/v1/shopkeeper/shop/items/${item1Id}`)
      .set('Authorization', `Bearer ${shop1Token}`)
      .send({ isListed: false })
      .expect(200);
    expect(getBody<{ isListed: boolean }>(hidden).data.isListed).toBe(false);

    const custom = await request(app.getHttpServer())
      .post('/api/v1/shopkeeper/shop/products')
      .set('Authorization', `Bearer ${shop1Token}`)
      .send({
        name: 'E2E Shop1 Special Chutney',
        categoryId: subCat.id,
        packSizeValue: 250,
        packSizeUnit: PackSizeUnit.G,
      })
      .expect(201);
    const customId = getBody<{ id: string }>(custom).data.id;
    createdProductIds.push(customId);

    const s1Browse = await request(app.getHttpServer())
      .get('/api/v1/shopkeeper/catalogue/products?search=E2E%20Shop1%20Special')
      .set('Authorization', `Bearer ${shop1Token}`)
      .expect(200);
    const s1Items = getBody<{ items: { id: string }[] }>(s1Browse).data.items;
    expect(s1Items.some((p) => p.id === customId)).toBe(true);

    const s2Browse = await request(app.getHttpServer())
      .get('/api/v1/shopkeeper/catalogue/products?search=E2E%20Shop1%20Special')
      .set('Authorization', `Bearer ${shop2Token}`)
      .expect(200);
    const s2Items = getBody<{ items: { id: string }[] }>(s2Browse).data.items;
    expect(s2Items.some((p) => p.id === customId)).toBe(false);

    await expect(
      prisma.$executeRawUnsafe(
        `INSERT INTO "shop_items" ("shop_id", "product_id", "price_paise", "mrp_paise", "updated_at") VALUES ($1::uuid, $2::uuid, 5000, 4000, NOW())`,
        shop1Id,
        customId,
      ),
    ).rejects.toThrow(/shop_items_price_lte_mrp_check/);

    await expect(
      prisma.$executeRawUnsafe(
        `INSERT INTO "products" ("name", "category_id", "pack_size_value", "pack_size_unit", "source", "owner_shop_id", "updated_at") VALUES ('Orphan Custom', $1::uuid, 1, 'PC', $2::product_source, NULL, NOW())`,
        subCat.id,
        ProductSource.SHOP_CUSTOM,
      ),
    ).rejects.toThrow(/products_source_owner_check/);
  });
});
