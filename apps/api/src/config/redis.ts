import { Redis } from 'ioredis';
import { env } from './env.js';
import { logger } from './logger.js';

export const redis = new Redis(env.REDIS_URL, {
  maxRetriesPerRequest: 1, // fail quickly instead of waiting forever when Redis is down
  lazyConnect: true, // connect when first used
});

// pino prints the error details only under the name "err"
redis.on('error', (error) => logger.error({ err: error }, 'Redis error'));
