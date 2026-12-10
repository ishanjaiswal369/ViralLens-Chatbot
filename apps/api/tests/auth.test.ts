import { AwilixContainer } from 'awilix';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { loadEnv } from '../src/config/env.js';
import { Cradle, createAppContainer } from '../src/container.js';
import { createTestDb } from './testDb.js';

let testDb: Awaited<ReturnType<typeof createTestDb>>;
let container: AwilixContainer<Cradle>;

beforeAll(async () => {
  testDb = await createTestDb('test_auth');
  container = createAppContainer({ ...loadEnv(), DATABASE_URL: testDb.url, LOG_LEVEL: 'fatal' });
});

afterAll(async () => {
  await container.cradle.db.destroy();
  await testDb.drop();
});

// a new app for every test, so the rate limit starts from zero
const newApp = () => createApp(container);
// an "agent" remembers cookies, like a browser
const newBrowser = () => request.agent(newApp());

const user = { email: 'ishan@example.test', password: 'secret-password' };

describe('POST /auth/register', () => {
  it('creates the user and logs them in', async () => {
    const response = await request(newApp()).post('/auth/register').send(user);

    expect(response.status).toBe(201);
    expect(response.body.user.email).toBe(user.email);
    expect(response.body.user.password_hash).toBeUndefined();
    expect(response.headers['set-cookie']?.[0]).toMatch(/token=.+HttpOnly/);
  });

  it('rejects an email that is already used, in any letter case', async () => {
    const response = await request(newApp())
      .post('/auth/register')
      .send({ ...user, email: 'ISHAN@example.test' });

    expect(response.status).toBe(409);
  });

  it('rejects bad input', async () => {
    const response = await request(newApp())
      .post('/auth/register')
      .send({ email: 'not-an-email', password: 'short' });

    expect(response.status).toBe(400);
  });
});

describe('POST /auth/login', () => {
  it('logs in with the right password', async () => {
    const response = await request(newApp()).post('/auth/login').send(user);

    expect(response.status).toBe(200);
    expect(response.headers['set-cookie']?.[0]).toMatch(/token=/);
  });

  it('gives the same error for a wrong password and an unknown email', async () => {
    const wrongPassword = await request(newApp())
      .post('/auth/login')
      .send({ ...user, password: 'wrong-password' });
    const unknownEmail = await request(newApp())
      .post('/auth/login')
      .send({ ...user, email: 'nobody@example.test' });

    expect(wrongPassword.status).toBe(401);
    expect(unknownEmail.status).toBe(401);
    expect(wrongPassword.body.error).toBe(unknownEmail.body.error);
  });

  it('blocks after 10 tries', async () => {
    const app = newApp();
    for (let i = 0; i < 10; i++) {
      await request(app).post('/auth/login').send(user);
    }
    const response = await request(app).post('/auth/login').send(user);

    expect(response.status).toBe(429);
  });
});

describe('GET /auth/me', () => {
  it('returns the logged in user', async () => {
    const browser = newBrowser();
    await browser.post('/auth/login').send(user);
    const response = await browser.get('/auth/me');

    expect(response.status).toBe(200);
    expect(response.body.user.email).toBe(user.email);
    expect(response.body.user.password_hash).toBeUndefined();
  });

  it('rejects a missing or fake cookie', async () => {
    const noCookie = await request(newApp()).get('/auth/me');
    const fakeCookie = await request(newApp()).get('/auth/me').set('Cookie', 'token=fake');

    expect(noCookie.status).toBe(401);
    expect(fakeCookie.status).toBe(401);
  });
});

describe('POST /auth/logout', () => {
  it('removes the cookie', async () => {
    const browser = newBrowser();
    await browser.post('/auth/login').send(user);

    expect((await browser.post('/auth/logout')).status).toBe(204);
    expect((await browser.get('/auth/me')).status).toBe(401);
  });
});
