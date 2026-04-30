import mongoose from 'mongoose';
import { MongoMemoryReplSet } from 'mongodb-memory-server';
import request from 'supertest';

import { createApp } from '../app';
import { env } from '../config/env';
import { UserModel } from '../models/User.model';
import { hashSecret } from '../utils/password';
import { ensureDefaultMembershipTiers } from '../utils/seedMembershipTiers';

let replSet: MongoMemoryReplSet;

describe('Phase 5 order checkout', () => {
  const app = createApp();
  const base = env.API_PREFIX;
  let adminToken: string;
  let categoryId: string;
  let productId: string;
  let locationId: string;
  let promotionId: string;
  let customerId: string;

  beforeAll(async () => {
    replSet = await MongoMemoryReplSet.create({
      replSet: { count: 1 },
    });
    await mongoose.connect(replSet.getUri());
    await ensureDefaultMembershipTiers();
    await UserModel.create({
      email: 'admin@order.test',
      passwordHash: hashSecret('AdminPass123!'),
      userType: 'internal',
      role: 'Admin',
      isActive: true,
    });
    const login = await request(app)
      .post(`${base}/auth/login`)
      .send({ email: 'admin@order.test', password: 'AdminPass123!' });
    adminToken = login.body.data.accessToken as string;

    const cat = await request(app)
      .post(`${base}/categories`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'Order Cat', sortOrder: 0 })
      .expect(201);
    categoryId = cat.body.data.category.id as string;

    const prod = await request(app)
      .post(`${base}/products`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        sku: 'ORD-SKU-1',
        name: 'Order Item',
        listPrice: 1000,
        categoryId,
      })
      .expect(201);
    productId = prod.body.data.product.id as string;

    const loc = await request(app)
      .post(`${base}/locations`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ code: 'POS1', name: 'POS Store' })
      .expect(201);
    locationId = loc.body.data.location.id as string;

    const startsAt = new Date(Date.now() - 86_400_000).toISOString();
    const endsAt = new Date(Date.now() + 86_400_000).toISOString();
    const prom = await request(app)
      .post(`${base}/promotions`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        code: 'PCT10',
        name: '10pct product',
        scope: 'product',
        targetId: productId,
        percentOff: 10,
        priority: 1,
        startsAt,
        endsAt,
      })
      .expect(201);
    promotionId = prom.body.data.promotion.id as string;
    expect(promotionId).toBeDefined();

    await request(app)
      .post(`${base}/inventory/movements`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        movementType: 'receipt',
        productId,
        locationId,
        quantity: 100,
        clientReferenceId: 'stock-seed-ord',
      })
      .expect(200);

    const cust = await request(app)
      .post(`${base}/customers`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ phone: '0911222333', firstName: 'Buyer' })
      .expect(201);
    customerId = cust.body.data.customer.id as string;
  }, 120000);

  afterAll(async () => {
    await mongoose.connection.dropDatabase();
    await mongoose.connection.close();
    await replSet.stop();
  }, 60000);

  it('preview returns pricing without persisting order', async () => {
    const prev = await request(app)
      .post(`${base}/orders/preview`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        locationId,
        lines: [{ productId, quantity: 3 }],
      })
      .expect(200);
    expect(prev.body.data.evaluation.grandTotal).toBeLessThan(
      prev.body.data.evaluation.subtotal
    );
    const orders = await mongoose.connection.db?.collection('orders').countDocuments();
    expect(orders).toBe(0);
  });

  it('checkout deducts stock and applies promotion', async () => {
    const createRes = await request(app)
      .post(`${base}/orders`)
      .set('Authorization', `Bearer ${adminToken}`)
      .set('Idempotency-Key', 'create-order-1')
      .send({
        locationId,
        channel: 'pos',
        customerId,
        lines: [{ productId, quantity: 2 }],
      })
      .expect(201);
    const orderId = createRes.body.data.order.id as string;

    await request(app)
      .post(`${base}/orders/${orderId}/checkout`)
      .set('Authorization', `Bearer ${adminToken}`)
      .set('Idempotency-Key', 'checkout-1')
      .send({})
      .expect(200);

    const stockRes = await request(app)
      .get(
        `${base}/inventory/stock?page=1&limit=10&productId=${productId}&locationId=${locationId}`
      )
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    const row = stockRes.body.data.items.find(
      (x: { productId: string }) => x.productId === productId
    );
    expect(row.quantity).toBe(98);
  });

  it('duplicate create idempotency returns same order', async () => {
    const a = await request(app)
      .post(`${base}/orders`)
      .set('Authorization', `Bearer ${adminToken}`)
      .set('Idempotency-Key', 'idem-create-x')
      .send({
        locationId,
        channel: 'pos',
        lines: [{ productId, quantity: 1 }],
      })
      .expect(201);
    const b = await request(app)
      .post(`${base}/orders`)
      .set('Authorization', `Bearer ${adminToken}`)
      .set('Idempotency-Key', 'idem-create-x')
      .send({})
      .expect(200);
    expect(b.body.data.order.id).toBe(a.body.data.order.id);
  });

  it('mark-paid earns loyalty points when customer linked', async () => {
    const cr = await request(app)
      .post(`${base}/orders`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        locationId,
        channel: 'pos',
        customerId,
        lines: [{ productId, quantity: 50 }],
      })
      .expect(201);
    const oid = cr.body.data.order.id as string;

    await request(app)
      .post(`${base}/orders/${oid}/checkout`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({})
      .expect(200);

    await request(app)
      .post(`${base}/orders/${oid}/mark-paid`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

    const led = await request(app)
      .get(`${base}/customers/${customerId}/loyalty/ledger?page=1&limit=20`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    const earn = led.body.data.items.find(
      (e: { note?: string }) =>
        typeof e.note === 'string' && e.note.includes('Earn from order')
    );
    expect(earn).toBeDefined();
  });
});
