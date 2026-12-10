// The API adds jobs here; the worker (documentWorker.ts) picks them up.
import { Queue } from 'bullmq';
import { Redis } from 'ioredis';

export function createDocumentQueue(redis: Redis) {
  return new Queue('documents', {
    connection: redis,
    defaultJobOptions: {
      attempts: 3, // try again if it fails
      backoff: { type: 'exponential', delay: 5000 },
      removeOnComplete: true,
    },
  });
}
