import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import request from 'supertest';

import { createApp } from '../app';
import { env } from '../config/env';
import { UserModel } from '../models/User.model';
import { hashSecret } from '../utils/password';

let mongoServer: MongoMemoryServer;

describe('Phase 2 catalog master data', () => {
  const app = createApp();
  const base = env.API_PREFIX;
  let adminToken: string;
  let categoryRootId: string;

  beforeAll(async () => {
    mongoServer = await MongoMemoryServer.create();
    await mongoose.connect(mongoServer.getUri());
    await UserModel.create({
      email: 'admin@catalog.test',
      passwordHash: hashSecret('AdminPass123!'),
      userType: 'internal',
      role: 'Admin',
      isActive: true,
    });
    const login = await request(app)
      .post(`${base}/auth/login`)
      .send({ email: 'admin@catalog.test', password: 'AdminPass123!' });
    adminToken = login.body.data.accessToken as string;
  }, 60000);

  afterAll(async () => {
    await mongoose.connection.dropDatabase();
    await mongoose.connection.close();
    await mongoServer.stop();
  });

  it('creates brand → category → supplier → product chain', async () => {
    const brandRes = await request(app)
      .post(`${base}/brands`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'Test Brand', isActive: true })
      .expect(201);
    const brandId = brandRes.body.data.brand.id as string;

    const catRoot = await request(app)
      .post(`${base}/categories`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'Root Cat', sortOrder: 0 })
      .expect(201);
    categoryRootId = catRoot.body.data.category.id as string;

    await request(app)
      .post(`${base}/categories`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'Child Cat', parentId: categoryRootId })
      .expect(201);

    const supRes = await request(app)
      .post(`${base}/suppliers`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        code: 'SUPP01',
        name: 'Supplier One',
        status: 'active',
      })
      .expect(201);
    const supplierId = supRes.body.data.supplier.id as string;

    const prodRes = await request(app)
      .post(`${base}/products`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        sku: 'SKU-001',
        barcode: '8851234567890',
        name: 'Milk 1L',
        listPrice: 35000,
        categoryId: categoryRootId,
        brandId,
        supplierId,
      })
      .expect(201);
    expect(prodRes.body.data.product.sku).toBe('SKU-001');
  });

  it('returns 409 duplicate SKU', async () => {
    await request(app)
      .post(`${base}/products`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        sku: 'SKU-001',
        name: 'Dup',
        listPrice: 1,
        categoryId: categoryRootId,
      })
      .expect(409);
  });

  it('blocks deleting category with children', async () => {
    await request(app)
      .delete(`${base}/categories/${categoryRootId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(409);
  });

  it('lists products with filters', async () => {
    const res = await request(app)
      .get(`${base}/products?page=1&limit=10&q=Milk`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(res.body.data.items.length).toBeGreaterThanOrEqual(1);
  });

  it('returns category tree', async () => {
    const res = await request(app)
      .get(`${base}/categories/tree`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(Array.isArray(res.body.data.tree)).toBe(true);
    expect(res.body.data.tree.length).toBeGreaterThan(0);
  });

  it('customer cannot access catalog without permission', async () => {
    await request(app)
      .post(`${base}/auth/register`)
      .send({ email: 'cust@c.test', password: 'Password12' })
      .expect(201);
    const custLogin = await request(app)
      .post(`${base}/auth/login`)
      .send({ email: 'cust@c.test', password: 'Password12' })
      .expect(200);
    const custToken = custLogin.body.data.accessToken as string;
    await request(app)
      .get(`${base}/products`)
      .set('Authorization', `Bearer ${custToken}`)
      .expect(403);
  });
});
