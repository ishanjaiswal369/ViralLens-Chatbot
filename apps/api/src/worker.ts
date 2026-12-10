// Runs slow background jobs, separate from the API. Run with: pnpm dev:worker
import { Worker } from 'bullmq';
import { Redis } from 'ioredis';
import { loadEnv } from './config/env.js';
import { createLogger } from './config/logger.js';

const env = loadEnv();
const logger = createLogger(env.LOG_LEVEL);

// BullMQ needs maxRetriesPerRequest: null
const connection = new Redis(env.REDIS_URL, { maxRetriesPerRequest: null });

const worker = new Worker(
  'documents',
  async (job) => {
    // document processing is added in Phase 3
    logger.info({ jobId: job.id }, 'Job received');
  },
  { connection },
);

worker.on('ready', () => logger.info('Worker ready'));
worker.on('error', (error) => logger.error({ err: error }, 'Worker error'));
