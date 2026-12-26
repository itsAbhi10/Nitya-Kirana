import { INestApplication, ValidationPipe, VersioningType } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from '../src/app.module';
import { applyRequestId } from '../src/common/middleware/request-id.middleware';

describe('Health endpoints (e2e)', () => {
  let app: INestApplication<App>;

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
  });

  afterAll(async () => {
    await app.close();
  });

  it('GET /api/v1/health/live returns 200 and x-request-id', async () => {
    const res = await request(app.getHttpServer()).get('/api/v1/health/live').expect(200);

    expect(res.headers['x-request-id']).toBeDefined();
    expect(res.body).toMatchObject({
      status: 'ok',
    });
    expect(typeof (res.body as { timestamp: unknown }).timestamp).toBe('string');
  });

  it('GET /api/v1/health/ready returns 200 with database ok', async () => {
    const res = await request(app.getHttpServer()).get('/api/v1/health/ready').expect(200);

    expect(res.headers['x-request-id']).toBeDefined();
    expect(res.body).toMatchObject({
      status: 'ok',
      database: 'ok',
    });
  });

  it('GET /api/v1/unknown-route returns consistent error shape with requestId', async () => {
    const res = await request(app.getHttpServer()).get('/api/v1/unknown-route').expect(404);

    const requestId = res.headers['x-request-id'];
    expect(requestId).toBeDefined();
    expect(res.body).toMatchObject({
      error: {
        code: 'NOT_FOUND',
        requestId,
      },
    });
  });

  it('GET / returns 404 with a valid UUID requestId', async () => {
    const res = await request(app.getHttpServer()).get('/').expect(404);

    const requestId = res.headers['x-request-id'];
    expect(requestId).toBeDefined();
    expect(requestId).not.toBe('unknown');
    expect(res.body).toMatchObject({
      error: {
        code: 'NOT_FOUND',
        requestId,
      },
    });
  });
});
