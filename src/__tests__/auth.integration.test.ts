import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import request from 'supertest';

import { createApp } from '../app';
import { env } from '../config/env';
import { UserModel } from '../models/User.model';
import { hashSecret } from '../utils/password';

let mongoServer: MongoMemoryServer;

describe('Phase 1 auth & RBAC', () => {
  const app = createApp();
  const base = env.API_PREFIX;

  beforeAll(async () => {
    mongoServer = await MongoMemoryServer.create();
    await mongoose.connect(mongoServer.getUri());
    await UserModel.create({
      email: 'admin@test.com',
      passwordHash: hashSecret('AdminPass123!'),
      userType: 'internal',
      role: 'Admin',
      isActive: true,
    });
    await UserModel.create({
      email: 'manager@test.com',
      passwordHash: hashSecret('ManagerPass123!'),
      userType: 'internal',
      role: 'Manager',
      isActive: true,
    });
  }, 60000);

  afterAll(async () => {
    await mongoose.connection.dropDatabase();
    await mongoose.connection.close();
    await mongoServer.stop();
  });

  it('registers a customer', async () => {
    const res = await request(app)
      .post(`${base}/auth/register`)
      .send({
        email: 'cust@test.com',
        password: 'Customer12',
      })
      .expect(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.accessToken).toBeDefined();
    expect(res.body.data.user.role).toBe('Customer');
  });

  it('logs in admin and accesses admin-only route', async () => {
    const login = await request(app)
      .post(`${base}/auth/login`)
      .send({ email: 'admin@test.com', password: 'AdminPass123!' })
      .expect(200);
    const token = login.body.data.accessToken as string;
    const res = await request(app)
      .get(`${base}/users/admin/report`)
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    expect(res.body.data.scope).toBe('admin');
  });

  it('returns 403 when customer calls internal list', async () => {
    const reg = await request(app)
      .post(`${base}/auth/register`)
      .send({
        email: 'cust2@test.com',
        password: 'Customer12',
      })
      .expect(201);
    const token = reg.body.data.accessToken as string;
    await request(app)
      .get(`${base}/users`)
      .set('Authorization', `Bearer ${token}`)
      .expect(403);
  });

  it('allows manager to list users', async () => {
    const login = await request(app)
      .post(`${base}/auth/login`)
      .send({ email: 'manager@test.com', password: 'ManagerPass123!' })
      .expect(200);
    const token = login.body.data.accessToken as string;
    const res = await request(app)
      .get(`${base}/users?page=1&limit=10`)
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    expect(res.body.success).toBe(true);
    expect(Array.isArray(res.body.data.items)).toBe(true);
  });

  it('refresh returns new tokens', async () => {
    const login = await request(app)
      .post(`${base}/auth/login`)
      .send({ email: 'admin@test.com', password: 'AdminPass123!' })
      .expect(200);
    const refreshToken = login.body.data.refreshToken as string;
    const res = await request(app)
      .post(`${base}/auth/refresh`)
      .send({ refreshToken })
      .expect(200);
    expect(res.body.data.accessToken).toBeDefined();
    expect(res.body.data.refreshToken).toBeDefined();
  });
});
