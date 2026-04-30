import mongoose from 'mongoose';
import { MongoMemoryReplSet } from 'mongodb-memory-server';
import request from 'supertest';

import { createApp } from '../app';
import { env } from '../config/env';
import { UserModel } from '../models/User.model';
import { hashSecret } from '../utils/password';
import { ensureDefaultMembershipTiers } from '../utils/seedMembershipTiers';
import { computeEarnPointsFromVnd } from '../utils/loyaltyPoints';
import { onOrderPaidStub } from '../services/orderHooks.stub';

let replSet: MongoMemoryReplSet;

describe('Phase 4 customer and loyalty', () => {
  const app = createApp();
  const base = env.API_PREFIX;
  let adminToken: string;
  let customerId: string;

  beforeAll(async () => {
    replSet = await MongoMemoryReplSet.create({
      replSet: { count: 1 },
    });
    await mongoose.connect(replSet.getUri());
    await ensureDefaultMembershipTiers();
    await UserModel.create({
      email: 'admin@loyal.test',
      passwordHash: hashSecret('AdminPass123!'),
      userType: 'internal',
      role: 'Admin',
      isActive: true,
    });
    const login = await request(app)
      .post(`${base}/auth/login`)
      .send({ email: 'admin@loyal.test', password: 'AdminPass123!' });
    adminToken = login.body.data.accessToken as string;

    const c = await request(app)
      .post(`${base}/customers`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ phone: '0909123456', firstName: 'Loyal', lastName: 'Test' })
      .expect(201);
    customerId = c.body.data.customer.id as string;
  }, 120000);

  afterAll(async () => {
    await mongoose.connection.dropDatabase();
    await mongoose.connection.close();
    await replSet.stop();
  }, 60000);

  it('computeEarnPointsFromVnd uses floor of VND/1000', () => {
    expect(
      computeEarnPointsFromVnd(1999, {
        earnPointsPer1000Vnd: 1,
        maxEarnPointsPerOrder: null,
      })
    ).toBe(1);
    expect(
      computeEarnPointsFromVnd(10_000, {
        earnPointsPer1000Vnd: 1,
        maxEarnPointsPerOrder: 5,
      })
    ).toBe(5);
  });

  it('earn from VND updates balance and ledger', async () => {
    const res = await request(app)
      .post(`${base}/customers/${customerId}/loyalty/earn`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        clientReferenceId: 'earn-vnd-1',
        amountVnd: 10_000,
        note: 'test',
      })
      .expect(200);
    expect(res.body.data.balance).toBe(10);
    expect(res.body.data.ledger.deltaPoints).toBe(10);
  });

  it('redeem over balance returns 400', async () => {
    await request(app)
      .post(`${base}/customers/${customerId}/loyalty/redeem`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        points: 1_000_000,
        clientReferenceId: 'redeem-fail-1',
      })
      .expect(400);
  });

  it('duplicate clientReferenceId on redeem is idempotent', async () => {
    await request(app)
      .post(`${base}/customers/${customerId}/loyalty/earn`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        clientReferenceId: 'earn-explicit-1',
        explicitPoints: 100,
      })
      .expect(200);

    const first = await request(app)
      .post(`${base}/customers/${customerId}/loyalty/redeem`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        points: 5,
        clientReferenceId: 'idem-redeem-1',
      })
      .expect(200);
    const ledgerId = first.body.data.ledger.id as string;

    const second = await request(app)
      .post(`${base}/customers/${customerId}/loyalty/redeem`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        points: 5,
        clientReferenceId: 'idem-redeem-1',
      })
      .expect(200);
    expect(second.body.data.ledger.id).toBe(ledgerId);
  });

  it('GET loyalty summary and ledger', async () => {
    const sum = await request(app)
      .get(`${base}/customers/${customerId}/loyalty`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(sum.body.data.customer.id).toBe(customerId);
    expect(sum.body.data.tier.code).toBeDefined();

    const led = await request(app)
      .get(`${base}/customers/${customerId}/loyalty/ledger?page=1&limit=20`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(led.body.data.total).toBeGreaterThanOrEqual(1);
  });

  it('onOrderPaidStub awards points (idempotent key)', async () => {
    const r = await onOrderPaidStub({
      customerId,
      amountVnd: 5000,
      idempotencyKey: 'order-paid-stub-1',
    });
    expect(r.ledger.entryType).toBe('earn');
    const r2 = await onOrderPaidStub({
      customerId,
      amountVnd: 5000,
      idempotencyKey: 'order-paid-stub-1',
    });
    expect(r2.ledger.id).toBe(r.ledger.id);
  });
});
