// Slow work on documents runs in the background.
// addDocumentJob() puts a job in Redis, and the worker picks it up.
import { Queue, Worker } from 'bullmq';
import { Redis } from 'ioredis';
import { env } from '../config/env.js';
import { logger } from '../config/logger.js';
import { redis } from '../config/redis.js';

const queue = new Queue('documents', {
  connection: redis,
  defaultJobOptions: {
    attempts: 3, // try again if it fails
    backoff: { type: 'exponential', delay: 5000 },
    removeOnComplete: true,
  },
});

export async function addDocumentJob(versionId: string) {
  await queue.add('process', { versionId }, { jobId: versionId });
}

export function startDocumentWorker() {
  // the worker needs its own connection, with maxRetriesPerRequest: null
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
}
