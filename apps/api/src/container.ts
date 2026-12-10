// The service container (like Laravel's). Register a thing here once,
// then any class can ask for it by name in its constructor.
import { asClass, asFunction, asValue, createContainer, InjectionMode } from 'awilix';
import { Queue } from 'bullmq';
import { Redis } from 'ioredis';
import { Knex } from 'knex';
import { Logger } from 'pino';
import { Env } from './config/env.js';
import { createLogger } from './config/logger.js';
import { createRedis } from './config/redis.js';
import { createDb } from './database/db.js';
import { createDocumentQueue } from './jobs/documentQueue.js';
import { LocalStorage, StorageDriver } from './providers/storage.js';
import { DocumentRepository } from './repositories/documentRepository.js';
import { DocumentService } from './services/documentService.js';
import { UserRepository } from './repositories/userRepository.js';
import { AuthService } from './services/authService.js';
import { HealthService } from './services/healthService.js';

export interface Cradle {
  env: Env;
  logger: Logger;
  db: Knex;
  redis: Redis;
  healthService: HealthService;
  authService: AuthService;
  userRepository: UserRepository;
  storage: StorageDriver;
  documentQueue: Queue;
  documentService: DocumentService;
  documentRepository: DocumentRepository;
}

export function createAppContainer(env: Env) {
  const container = createContainer<Cradle>({ injectionMode: InjectionMode.PROXY });

  container.register({
    env: asValue(env),
    // singleton = created once and shared
    logger: asFunction(() => createLogger(env.LOG_LEVEL)).singleton(),
    // created right away, because the models need the connection
    db: asValue(createDb(env.DATABASE_URL)),
    redis: asFunction(({ logger }: Cradle) => createRedis(env.REDIS_URL, logger)).singleton(),
    // scoped = created once per request
    healthService: asClass(HealthService).scoped(),
    authService: asClass(AuthService).scoped(),
    userRepository: asClass(UserRepository).scoped(),
    storage: asValue(new LocalStorage(env.STORAGE_DIR)),
    documentQueue: asFunction(({ redis }: Cradle) => createDocumentQueue(redis)).singleton(),
    documentService: asClass(DocumentService).scoped(),
    documentRepository: asClass(DocumentRepository).scoped(),
  });

  return container;
}
