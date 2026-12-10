// Runs slow background jobs (BullMQ keeps the waiting jobs in Redis).
import { Worker } from 'bullmq';
import { Redis } from 'ioredis';
import { Logger } from 'pino';

export function startDocumentWorker(redisUrl: string, logger: Logger) {
  // BullMQ needs maxRetriesPerRequest: null
  const connection = new Redis(redisUrl, { maxRetriesPerRequest: null });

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

  return worker;
}
