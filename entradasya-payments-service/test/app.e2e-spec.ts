import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from './../src/app.module';

describe('Payments health (e2e)', () => {
  let app: INestApplication<App>;

  beforeEach(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    await app.init();
  });

  it('/health/live (GET)', () => {
    return request(app.getHttpServer())
      .get('/health/live')
      .expect(200)
      .expect({ service: 'payments-service', status: 'ok' });
  });

  it('protege los pagos internos sin API key', () => {
    return request(app.getHttpServer())
      .post('/internal/payments')
      .send({})
      .expect(401);
  });

  afterEach(async () => {
    await app.close();
  });
});
