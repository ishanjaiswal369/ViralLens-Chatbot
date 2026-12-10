import { asValue } from 'awilix';
import request from 'supertest';
import { afterAll, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { loadEnv } from '../src/config/env.js';
import { createAppContainer } from '../src/container.js';

// needs Postgres and Redis running: docker compose up -d postgres redis
const container = createAppContainer({ ...loadEnv(), LOG_LEVEL: 'fatal' });

afterAll(async () => {
  await container.cradle.db.destroy();
});

it('reports healthy when database and redis are up', async () => {
  const redis = container.cradle.redis;
  const response = await request(createApp(container)).get('/health');
  redis.disconnect();

  expect(response.status).toBe(200);
  expect(response.body).toEqual({ ok: true, database: true, redis: true });
  expect(response.headers['x-request-id']).toBeDefined();
});

it('returns 503 when redis is down', async () => {
  // swap the real redis for a broken one
  container.register({
    redis: asValue({ ping: () => Promise.reject(new Error('down')) } as any),
  });

  const response = await request(createApp(container)).get('/health');

  expect(response.status).toBe(503);
  expect(response.body).toEqual({ ok: false, database: true, redis: false });
});

it('returns a JSON 404 for unknown routes', async () => {
  const response = await request(createApp(container)).get('/nope');

  expect(response.status).toBe(404);
  expect(response.body).toMatchObject({ error: 'Not found' });
});
