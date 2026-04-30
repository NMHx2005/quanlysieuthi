import mongoose from 'mongoose';
import { MongoMemoryReplSet } from 'mongodb-memory-server';
import request from 'supertest';

import { createApp } from '../app';
import { env } from '../config/env';
import { UserModel } from '../models/User.model';
import { hashSecret } from '../utils/password';
import { ensureDefaultMembershipTiers } from '../utils/seedMembershipTiers';

jest.mock('../payments/payos.client', () => ({
  isPayosCredentialsConfigured: jest.fn(() => true),
  isPayosRedirectUrlsConfigured: jest.fn(() => true),
  createPaymentLink: jest.fn(
    async (payload: { orderCode: number; amount: number }) => ({
      checkoutUrl: 'https://checkout.test/pay',
      qrCode: 'qr-b64',
      orderCode: payload.orderCode,
      paymentLinkId: 'plink_test',
      amount: payload.amount,
      expiredAt: Math.floor(Date.now() / 1000) + 3600,
    })
  ),
  verifyPaymentWebhookData: jest.fn(
    (body: { data: Record<string, unknown> }) => body.data
  ),
  getPaymentLinkInformation: jest.fn(),
}));

let replSet: MongoMemoryReplSet;

describe('Phase 6 PayOS payment', () => {
  const app = createApp();
  const base = env.API_PREFIX;
  let adminToken: string;
  let categoryId: string;
  let productId: string;
  let locationId: string;
  let customerId: string;

  beforeAll(async () => {
    replSet = await MongoMemoryReplSet.create({
      replSet: { count: 1 },
    });
    await mongoose.connect(replSet.getUri());
    await ensureDefaultMembershipTiers();
    await UserModel.create({
      email: 'admin@payos.test',
      passwordHash: hashSecret('AdminPass123!'),
      userType: 'internal',
      role: 'Admin',
      isActive: true,
    });
    const login = await request(app)
      .post(`${base}/auth/login`)
      .send({ email: 'admin@payos.test', password: 'AdminPass123!' });
    adminToken = login.body.data.accessToken as string;

    const cat = await request(app)
      .post(`${base}/categories`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'PayOS Cat', sortOrder: 0 })
      .expect(201);
    categoryId = cat.body.data.category.id as string;

    const prod = await request(app)
      .post(`${base}/products`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        sku: 'PAYOS-SKU',
        name: 'PayOS Item',
        listPrice: 5000,
        categoryId,
      })
      .expect(201);
    productId = prod.body.data.product.id as string;

    const loc = await request(app)
      .post(`${base}/locations`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ code: 'WEB', name: 'Web Store' })
      .expect(201);
    locationId = loc.body.data.location.id as string;

    await request(app)
      .post(`${base}/inventory/movements`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        movementType: 'receipt',
        productId,
        locationId,
        quantity: 50,
        clientReferenceId: 'payos-stock',
      })
      .expect(200);

    const cust = await request(app)
      .post(`${base}/customers`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ phone: '0987654321', firstName: 'PayosBuyer' })
      .expect(201);
    customerId = cust.body.data.customer.id as string;
  }, 120000);

  afterAll(async () => {
    await mongoose.connection.dropDatabase();
    await mongoose.connection.close();
    await replSet.stop();
  }, 60000);

  function buildPayosWebhookEnvelope(
    inner: Record<string, unknown>
  ): Record<string, unknown> {
    return {
      code: '00',
      desc: 'success',
      success: true,
      data: inner,
      signature: 'mock-sig',
    };
  }

  it('creates payment link for confirmed online order', async () => {
    const createRes = await request(app)
      .post(`${base}/orders`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        locationId,
        channel: 'online',
        customerId,
        lines: [{ productId, quantity: 2 }],
      })
      .expect(201);
    const orderId = createRes.body.data.order.id as string;

    await request(app)
      .post(`${base}/orders/${orderId}/checkout`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({})
      .expect(200);

    const payRes = await request(app)
      .post(`${base}/orders/${orderId}/payments`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

    expect(payRes.body.data.payment.checkoutUrl).toContain('checkout.test');
    expect(payRes.body.data.payment.orderCode).toBeGreaterThanOrEqual(1_000_000);
  });

  it('webhook marks order paid, records transaction, earns loyalty; duplicate webhook is idempotent', async () => {
    const createRes = await request(app)
      .post(`${base}/orders`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        locationId,
        channel: 'online',
        customerId,
        lines: [{ productId, quantity: 4 }],
      })
      .expect(201);
    const orderId = createRes.body.data.order.id as string;

    await request(app)
      .post(`${base}/orders/${orderId}/checkout`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({})
      .expect(200);

    const orderBefore = await request(app)
      .get(`${base}/orders/${orderId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    const grandTotal = orderBefore.body.data.order.grandTotal as number;

    const payRes = await request(app)
      .post(`${base}/orders/${orderId}/payments`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    const orderCode = payRes.body.data.payment.orderCode as number;

    const inner = {
      orderCode,
      amount: grandTotal,
      description: 'test',
      accountNumber: '123',
      reference: 'payos-ref-int-test-1',
      transactionDateTime: new Date().toISOString(),
      currency: 'VND',
      paymentLinkId: 'plink_test',
      code: '00',
      desc: 'Thành công',
    };

    const envelope = buildPayosWebhookEnvelope(inner);

    const wh1 = await request(app)
      .post(`${base}/webhooks/payos`)
      .set('Content-Type', 'application/json')
      .send(JSON.stringify(envelope));
    expect(wh1.status).toBe(200);
    expect(wh1.body.data.duplicate).toBe(false);

    const orderAfter = await request(app)
      .get(`${base}/orders/${orderId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(orderAfter.body.data.order.status).toBe('paid');

    const wh2 = await request(app)
      .post(`${base}/webhooks/payos`)
      .set('Content-Type', 'application/json')
      .send(JSON.stringify(envelope));
    expect(wh2.status).toBe(200);
    expect(wh2.body.data.duplicate).toBe(true);

    const txList = await request(app)
      .get(`${base}/payments/transactions?page=1&limit=10&payosReference=payos-ref-int-test-1`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(txList.body.data.total).toBe(1);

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

  it('rejects PayOS payment for pos channel', async () => {
    const createRes = await request(app)
      .post(`${base}/orders`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        locationId,
        channel: 'pos',
        lines: [{ productId, quantity: 1 }],
      })
      .expect(201);
    const orderId = createRes.body.data.order.id as string;

    await request(app)
      .post(`${base}/orders/${orderId}/checkout`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({})
      .expect(200);

    await request(app)
      .post(`${base}/orders/${orderId}/payments`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(409);
  });
});
