// The service container (like Laravel's). Register a thing here once,
// then any class can ask for it by name in its constructor.
import { asClass, asFunction, asValue, createContainer, InjectionMode } from 'awilix';
import { Redis } from 'ioredis';
import { Knex } from 'knex';
import { Logger } from 'pino';
import { Env } from './config/env.js';
import { createLogger } from './config/logger.js';
import { createRedis } from './config/redis.js';
import { createDb } from './database/db.js';
import { HealthService } from './services/healthService.js';

export interface Cradle {
  env: Env;
  logger: Logger;
  db: Knex;
  redis: Redis;
  healthService: HealthService;
}

export function createAppContainer(env: Env) {
  const container = createContainer<Cradle>({ injectionMode: InjectionMode.PROXY });

  container.register({
    env: asValue(env),
    // singleton = created once and shared
    logger: asFunction(() => createLogger(env.LOG_LEVEL)).singleton(),
    db: asFunction(() => createDb(env.DATABASE_URL)).singleton(),
    redis: asFunction(({ logger }: Cradle) => createRedis(env.REDIS_URL, logger)).singleton(),
    // scoped = created once per request
    healthService: asClass(HealthService).scoped(),
  });

  return container;
}
