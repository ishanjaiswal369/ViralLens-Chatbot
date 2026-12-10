// Starts the API. Run with: pnpm dev
import { createApp } from './app.js';
import { loadEnv } from './config/env.js';
import { createAppContainer } from './container.js';

const env = loadEnv();
const container = createAppContainer(env);

createApp(container).listen(env.PORT, () => {
  container.cradle.logger.info(`API running on port ${env.PORT}`);
});
