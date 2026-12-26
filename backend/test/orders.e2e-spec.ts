import { INestApplication, ValidationPipe, VersioningType } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import {
  OrderStatus,
  PackSizeUnit,
  PaymentMethod,
  PaymentStatus,
  ProductStatus,
  ShopStatus,
  UserStatus,
} from '@prisma/client';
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

describe('Cart, Orders (COD) & Delivery Settings (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let tokenService: TokenService;
  let passwordService: PasswordService;
  let rolesService: RolesService;

  const testPhones = [
    '+919888444001', // shop 1
    '+919888444002', // shop 2
    '+919888444091', // customer 1
    '+919888444092', // customer 2
    '+919888444099', // admin
  ];

  let shop1Token: string;
  let shop2Token: string;
  let cust1Token: string;
  let cust2Token: string;
  let adminToken: string;

  let shop1Id: string;
  let shop2Id: string;
  let shop1ItemId: string;
  let shop2ItemId: string;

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
    app.enableVersioning({ type: VersioningType.URI, defaultVersion: '1' });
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

    await prisma.order.deleteMany({ where: { shop: { owner: { phone: { in: testPhones } } } } });
    await prisma.user.deleteMany({ where: { phone: { in: testPhones } } });
    await prisma.product.deleteMany({ where: { code: 'ORDTEST1' } });
    await prisma.category.deleteMany({ where: { code: 'ORDTEST_CAT' } });

    const passwordHash = await passwordService.hashPassword('TestPass123');
    const adminRoleId = rolesService.getIdByCode(ROLE_CODES.ADMIN);
    const shopRoleId = rolesService.getIdByCode(ROLE_CODES.SHOPKEEPER);
    const custRoleId = rolesService.getIdByCode(ROLE_CODES.CUSTOMER);

    const admin = await prisma.user.create({
      data: { phone: testPhones[4], passwordHash, roleId: adminRoleId, status: UserStatus.ACTIVE },
    });
    adminToken = (await tokenService.signAccessToken(admin.id, ROLE_CODES.ADMIN)).accessToken;

    const c1 = await prisma.user.create({
      data: {
        phone: testPhones[2],
        passwordHash,
        roleId: custRoleId,
        status: UserStatus.ACTIVE,
        customerProfile: { create: { fullName: 'Order Cust 1' } },
      },
    });
    cust1Token = (await tokenService.signAccessToken(c1.id, ROLE_CODES.CUSTOMER)).accessToken;

    const c2 = await prisma.user.create({
      data: {
        phone: testPhones[3],
        passwordHash,
        roleId: custRoleId,
        status: UserStatus.ACTIVE,
        customerProfile: { create: { fullName: 'Order Cust 2' } },
      },
    });
    cust2Token = (await tokenService.signAccessToken(c2.id, ROLE_CODES.CUSTOMER)).accessToken;

    const createShop = async (phone: string, name: string, fssai: string, act: string) => {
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
              addressLine: '50 Market Road',
              city: 'Bengaluru',
              state: 'Karnataka',
              pincode: '560077',
              shopActLicenceNumber: act,
              fssaiNumber: fssai,
              fssaiExpiryDate: new Date('2029-12-31'),
              status: ShopStatus.APPROVED,
            },
          },
        },
      });
      const shop = await prisma.shop.findUniqueOrThrow({ where: { ownerUserId: u.id } });
      const token = (await tokenService.signAccessToken(u.id, ROLE_CODES.SHOPKEEPER)).accessToken;
      return { shopId: shop.id, token };
    };

    const s1 = await createShop(testPhones[0], 'Order Shop 1', '77110011001101', 'ORD/ACT/1');
    shop1Id = s1.shopId;
    shop1Token = s1.token;

    const s2 = await createShop(testPhones[1], 'Order Shop 2', '77110011001102', 'ORD/ACT/2');
    shop2Id = s2.shopId;
    shop2Token = s2.token;

    const cat = await prisma.category.create({
      data: { code: 'ORDTEST_CAT', name: 'Order Test Cat', isActive: true },
    });
    const prod = await prisma.product.create({
      data: {
        code: 'ORDTEST1',
        name: 'Order Test Rice',
        brand: 'IndiaGate',
        categoryId: cat.id,
        packSizeValue: '5.000',
        packSizeUnit: PackSizeUnit.KG,
        status: ProductStatus.ACTIVE,
      },
    });

    const si1 = await prisma.shopItem.create({
      data: {
        shopId: shop1Id,
        productId: prod.id,
        pricePaise: 45000,
        mrpPaise: 50000,
        isListed: true,
        inStock: true,
      },
    });
    shop1ItemId = si1.id;

    const si2 = await prisma.shopItem.create({
      data: {
        shopId: shop2Id,
        productId: prod.id,
        pricePaise: 46000,
        mrpPaise: 50000,
        isListed: true,
        inStock: true,
      },
    });
    shop2ItemId = si2.id;
  });

  afterAll(async () => {
    await prisma.order.deleteMany({ where: { shopId: { in: [shop1Id, shop2Id] } } });
    await prisma.cart.deleteMany({ where: { shopId: { in: [shop1Id, shop2Id] } } });
    await prisma.shopItem.deleteMany({ where: { shopId: { in: [shop1Id, shop2Id] } } });
    await prisma.product.deleteMany({ where: { code: 'ORDTEST1' } });
    await prisma.category.deleteMany({ where: { code: 'ORDTEST_CAT' } });
    await prisma.user.deleteMany({ where: { phone: { in: testPhones } } });
    await app.close();
  });

  it('updates deliveryTimeInfo and exposes it in GET /customer/shops', async () => {
    await request(app.getHttpServer())
      .patch('/api/v1/shopkeeper/settings/delivery')
      .set('Authorization', `Bearer ${shop1Token}`)
      .send({ deliveryTimeInfo: 'Delivers in 45–60 mins' })
      .expect(200);

    const shops = await request(app.getHttpServer())
      .get('/api/v1/customer/shops?pincode=560077')
      .set('Authorization', `Bearer ${cust1Token}`)
      .expect(200);

    const s1 = getBody<{ items: { id: string; deliveryTimeInfo: string | null }[] }>(
      shops,
    ).data.items.find((s) => s.id === shop1Id);
    expect(s1?.deliveryTimeInfo).toBe('Delivers in 45–60 mins');
  });

  it('enforces single-shop cart conflict and replaceCartIfDifferentShop', async () => {
    await request(app.getHttpServer())
      .post('/api/v1/customer/cart/items')
      .set('Authorization', `Bearer ${cust1Token}`)
      .send({ shopItemId: shop1ItemId, quantity: 1 })
      .expect(200);

    const conflict = await request(app.getHttpServer())
      .post('/api/v1/customer/cart/items')
      .set('Authorization', `Bearer ${cust1Token}`)
      .send({ shopItemId: shop2ItemId, quantity: 1 })
      .expect(409);
    expect(getBody(conflict).error.code).toBe('CART_SHOP_CONFLICT');

    const replaced = await request(app.getHttpServer())
      .post('/api/v1/customer/cart/items')
      .set('Authorization', `Bearer ${cust1Token}`)
      .send({ shopItemId: shop2ItemId, quantity: 2, replaceCartIfDifferentShop: true })
      .expect(200);
    expect(getBody<{ shop: { id: string }; subtotalPaise: number }>(replaced).data.shop.id).toBe(
      shop2Id,
    );
    expect(getBody<{ subtotalPaise: number }>(replaced).data.subtotalPaise).toBe(92000);

    await request(app.getHttpServer())
      .delete('/api/v1/customer/cart')
      .set('Authorization', `Bearer ${cust1Token}`)
      .expect(204);
  });

  it('places COD order, preserves price snapshot, enforces state machine & role isolation', async () => {
    await request(app.getHttpServer())
      .post('/api/v1/customer/cart/items')
      .set('Authorization', `Bearer ${cust1Token}`)
      .send({ shopItemId: shop1ItemId, quantity: 2 })
      .expect(200);

    const placed = await request(app.getHttpServer())
      .post('/api/v1/customer/orders')
      .set('Authorization', `Bearer ${cust1Token}`)
      .send({
        deliveryAddressLine: '12 Main Street',
        deliveryCity: 'Bengaluru',
        deliveryPincode: '560077',
        paymentMethod: PaymentMethod.COD,
      })
      .expect(201);

    const orderData = getBody<{
      id: string;
      status: OrderStatus;
      paymentStatus: PaymentStatus;
      totalPaise: number;
      items: { unitPricePaise: number }[];
    }>(placed).data;
    const orderId = orderData.id;
    expect(orderData.status).toBe(OrderStatus.PLACED);
    expect(orderData.paymentStatus).toBe(PaymentStatus.PENDING);
    expect(orderData.totalPaise).toBe(90000);

    // Cart is cleared
    const cartAfter = await request(app.getHttpServer())
      .get('/api/v1/customer/cart')
      .set('Authorization', `Bearer ${cust1Token}`)
      .expect(200);
    expect(getBody(cartAfter).data).toBeNull();

    // Update ShopItem price -> historical OrderItem snapshot stays 45000
    await prisma.shopItem.update({
      where: { id: shop1ItemId },
      data: { pricePaise: 49000 },
    });

    // Role isolation: cust2 cannot view cust1's order; shop2 cannot accept shop1's order
    await request(app.getHttpServer())
      .get(`/api/v1/customer/orders/${orderId}`)
      .set('Authorization', `Bearer ${cust2Token}`)
      .expect(404);

    await request(app.getHttpServer())
      .post(`/api/v1/shopkeeper/orders/${orderId}/accept`)
      .set('Authorization', `Bearer ${shop2Token}`)
      .expect(404);

    // Invalid transition PLACED -> DELIVERED rejected with 422
    const invalid = await request(app.getHttpServer())
      .post(`/api/v1/shopkeeper/orders/${orderId}/status`)
      .set('Authorization', `Bearer ${shop1Token}`)
      .send({ status: OrderStatus.DELIVERED })
      .expect(422);
    expect(getBody(invalid).error.code).toBe('INVALID_ORDER_TRANSITION');

    // Full COD flow: PLACED -> ACCEPTED -> PACKED -> OUT_FOR_DELIVERY -> DELIVERED
    await request(app.getHttpServer())
      .post(`/api/v1/shopkeeper/orders/${orderId}/accept`)
      .set('Authorization', `Bearer ${shop1Token}`)
      .expect(200);

    await request(app.getHttpServer())
      .post(`/api/v1/shopkeeper/orders/${orderId}/status`)
      .set('Authorization', `Bearer ${shop1Token}`)
      .send({ status: OrderStatus.PACKED })
      .expect(200);

    await request(app.getHttpServer())
      .post(`/api/v1/shopkeeper/orders/${orderId}/status`)
      .set('Authorization', `Bearer ${shop1Token}`)
      .send({ status: OrderStatus.OUT_FOR_DELIVERY })
      .expect(200);

    const delivered = await request(app.getHttpServer())
      .post(`/api/v1/shopkeeper/orders/${orderId}/status`)
      .set('Authorization', `Bearer ${shop1Token}`)
      .send({ status: OrderStatus.DELIVERED })
      .expect(200);

    const delData = getBody<{
      status: OrderStatus;
      paymentStatus: PaymentStatus;
      items: { unitPricePaise: number }[];
    }>(delivered).data;
    expect(delData.status).toBe(OrderStatus.DELIVERED);
    expect(delData.paymentStatus).toBe(PaymentStatus.COLLECTED);
    expect(delData.items[0].unitPricePaise).toBe(45000);

    // Admin read-only orders view
    const adminList = await request(app.getHttpServer())
      .get('/api/v1/admin/orders')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(
      getBody<{ items: { id: string }[] }>(adminList).data.items.some((o) => o.id === orderId),
    ).toBe(true);
  });
});
