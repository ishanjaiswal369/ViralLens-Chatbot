import { Redis } from 'ioredis';
import { Logger } from 'pino';

export function createRedis(redisUrl: string, logger: Logger) {
  // maxRetriesPerRequest: fail quickly instead of waiting forever when Redis is down
  const redis = new Redis(redisUrl, { maxRetriesPerRequest: 1 });
  redis.on('error', (error) => logger.error({ error }, 'Redis error'));
  return redis;
}
