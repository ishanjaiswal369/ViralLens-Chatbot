import request from 'supertest';
import { afterAll, expect, it, vi } from 'vitest';
import { createApp } from '../src/app.js';
import { redis } from '../src/config/redis.js';
import { db } from '../src/database/db.js';

// needs Postgres and Redis running: docker compose up -d postgres redis
afterAll(async () => {
  redis.disconnect();
  await db.destroy();
});

it('reports healthy when database and redis are up', async () => {
  const response = await request(createApp()).get('/health');

  expect(response.status).toBe(200);
  expect(response.body).toEqual({ ok: true, database: true, redis: true });
  expect(response.headers['x-request-id']).toBeDefined();
});

it('returns 503 when redis is down', async () => {
  vi.spyOn(redis, 'ping').mockRejectedValueOnce(new Error('down'));

  const response = await request(createApp()).get('/health');

  expect(response.status).toBe(503);
  expect(response.body).toEqual({ ok: false, database: true, redis: false });
});

it('returns a JSON 404 for unknown routes', async () => {
  const response = await request(createApp()).get('/nope');

  expect(response.status).toBe(404);
  expect(response.body).toMatchObject({ error: 'Not found' });
});
