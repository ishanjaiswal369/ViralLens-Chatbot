import { describe, expect, it } from 'vitest';
import { loadEnv } from '../src/config/env.js';

const valid = {
  DATABASE_URL: 'postgres://app:app@localhost:5432/app',
  REDIS_URL: 'redis://localhost:6379',
  JWT_SECRET: 'test-secret-that-is-at-least-32-characters',
};

describe('loadEnv', () => {
  it('applies defaults', () => {
    expect(loadEnv(valid)).toMatchObject({ PORT: 3001, NODE_ENV: 'development' });
  });

  it('refuses the example secret', () => {
    const example = 'change-me-to-a-long-random-text-of-32-chars-or-more';
    expect(() => loadEnv({ ...valid, JWT_SECRET: example })).toThrow(/JWT_SECRET/);
  });

  it('makes a random secret when it is empty, except in production', () => {
    const withoutSecret = { ...valid, JWT_SECRET: undefined };

    expect(loadEnv(withoutSecret).JWT_SECRET).toHaveLength(64);
    expect(() => loadEnv({ ...withoutSecret, NODE_ENV: 'production' })).toThrow(/JWT_SECRET/);
  });

  it('needs a bucket name for s3', () => {
    expect(() => loadEnv({ ...valid, STORAGE_DRIVER: 's3' })).toThrow(/S3_BUCKET/);
  });

  it('names the missing variable', () => {
    expect(() => loadEnv({ REDIS_URL: valid.REDIS_URL })).toThrow(/DATABASE_URL/);
  });
});
