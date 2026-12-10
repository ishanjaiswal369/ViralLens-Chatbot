// Starts the API and the background worker. Run with: pnpm dev
import { createApp } from './app.js';
import { loadEnv } from './config/env.js';
import { createAppContainer } from './container.js';
import { startDocumentWorker } from './jobs/documentWorker.js';

const env = loadEnv();
const container = createAppContainer(env);
const { logger } = container.cradle;

createApp(container).listen(env.PORT, () => {
  logger.info(`API running on port ${env.PORT}`);
});

startDocumentWorker(env.REDIS_URL, logger);
