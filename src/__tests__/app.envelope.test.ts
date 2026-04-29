import request from 'supertest';

import { createApp } from '../app';
import { env } from '../config/env';

describe('Phase 0 envelope & routes', () => {
  const app = createApp();
  const prefix = env.API_PREFIX;

  it('GET /health returns success envelope with error null', async () => {
    const res = await request(app).get(`${prefix}/health`).expect(200);
    expect(res.body).toMatchObject({
      success: true,
      message: 'OK',
      error: null,
    });
    expect(res.body.data).toMatchObject({
      status: 'ok',
      db: expect.any(Number),
    });
    expect(typeof res.body.data.uptime).toBe('number');
  });

  it('unknown route returns 404 envelope', async () => {
    const res = await request(app)
      .get(`${prefix}/does-not-exist`)
      .expect(404);
    expect(res.body).toEqual({
      success: false,
      message: expect.stringContaining('Route not found'),
      error: null,
    });
  });

  it('AppError returns failure envelope', async () => {
    const res = await request(app)
      .get(`${prefix}/__error-envelope`)
      .expect(400);
    expect(res.body).toEqual({
      success: false,
      message: 'Envelope test',
      error: null,
    });
  });
});
