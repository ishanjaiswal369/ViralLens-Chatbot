// Starts the API and the background worker. Run with: pnpm dev
import { createApp } from './app.js';
import { env } from './config/env.js';
import { logger } from './config/logger.js';
import { startDocumentWorker } from './jobs/documents.js';

createApp().listen(env.PORT, () => {
  logger.info(`API running on port ${env.PORT}`);
});

startDocumentWorker();

if (env.LLM_PROVIDER === 'groq' && !env.GROQ_API_KEY) {
  logger.warn('GROQ_API_KEY is not set: answers and summaries will not work');
}
