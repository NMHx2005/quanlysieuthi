import mongoose from 'mongoose';
import { MongoMemoryReplSet } from 'mongodb-memory-server';
import request from 'supertest';

import { createApp } from '../app';
import { env } from '../config/env';
import { UserModel } from '../models/User.model';
import { hashSecret } from '../utils/password';

let replSet: MongoMemoryReplSet;

describe('Phase 3 inventory', () => {
  const app = createApp();
  const base = env.API_PREFIX;
  let adminToken: string;
  let categoryId: string;
  let productId: string;
  let locationId: string;

  beforeAll(async () => {
    replSet = await MongoMemoryReplSet.create({
      replSet: { count: 1 },
    });
    await mongoose.connect(replSet.getUri());
    await UserModel.create({
      email: 'admin@inv.test',
      passwordHash: hashSecret('AdminPass123!'),
      userType: 'internal',
      role: 'Admin',
      isActive: true,
    });
    const login = await request(app)
      .post(`${base}/auth/login`)
      .send({ email: 'admin@inv.test', password: 'AdminPass123!' });
    adminToken = login.body.data.accessToken as string;

    const cat = await request(app)
      .post(`${base}/categories`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'Inv Cat', sortOrder: 0 })
      .expect(201);
    categoryId = cat.body.data.category.id as string;

    const prod = await request(app)
      .post(`${base}/products`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        sku: 'INV-SKU-001',
        name: 'Inv Product',
        listPrice: 1000,
        categoryId,
        defaultReorderPoint: 10,
      })
      .expect(201);
    productId = prod.body.data.product.id as string;

    const loc = await request(app)
      .post(`${base}/locations`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ code: 'MAIN', name: 'Main store' })
      .expect(201);
    locationId = loc.body.data.location.id as string;
  }, 120000);

  afterAll(async () => {
    await mongoose.connection.dropDatabase();
    await mongoose.connection.close();
    await replSet.stop();
  }, 60000);

  it('receipt increases stock and records movement', async () => {
    const res = await request(app)
      .post(`${base}/inventory/movements`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        movementType: 'receipt',
        productId,
        locationId,
        quantity: 7,
        clientReferenceId: 'cli-receipt-1',
      })
      .expect(200);
    expect(res.body.data.stock.quantity).toBe(7);
    expect(res.body.data.movement.deltaQty).toBe(7);
    expect(res.body.data.movement.quantityAfter).toBe(7);
  });

  it('lists stock for product and location', async () => {
    const res = await request(app)
      .get(
        `${base}/inventory/stock?page=1&limit=20&productId=${productId}&locationId=${locationId}`
      )
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(res.body.data.total).toBeGreaterThanOrEqual(1);
    const row = res.body.data.items.find(
      (s: { productId: string }) => s.productId === productId
    );
    expect(row?.quantity).toBe(7);
  });

  it('issue over stock returns 400', async () => {
    await request(app)
      .post(`${base}/inventory/movements`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        movementType: 'issue',
        productId,
        locationId,
        quantity: 100,
        clientReferenceId: 'cli-issue-over',
      })
      .expect(400);
  });

  it('duplicate clientReferenceId is idempotent', async () => {
    const first = await request(app)
      .post(`${base}/inventory/movements`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        movementType: 'receipt',
        productId,
        locationId,
        quantity: 3,
        clientReferenceId: 'cli-idem-1',
      })
      .expect(200);
    const movId = first.body.data.movement.id as string;

    const second = await request(app)
      .post(`${base}/inventory/movements`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        movementType: 'receipt',
        productId,
        locationId,
        quantity: 3,
        clientReferenceId: 'cli-idem-1',
      })
      .expect(200);
    expect(second.body.data.movement.id).toBe(movId);
    expect(second.body.data.stock.quantity).toBe(first.body.data.stock.quantity);
  });

  it('returns low-stock rows when quantity <= effective reorder point', async () => {
    const res = await request(app)
      .get(`${base}/inventory/low-stock?page=1&limit=20&locationId=${locationId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(res.body.data.total).toBeGreaterThanOrEqual(1);
    const hit = res.body.data.items.find(
      (r: { productId: string }) => r.productId === productId
    );
    expect(hit).toBeDefined();
    expect(hit.effectiveReorderPoint).toBe(10);
  });
});
