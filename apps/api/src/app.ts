import { AwilixContainer } from 'awilix';
import { scopePerRequest } from 'awilix-express';
import cookieParser from 'cookie-parser';
import express from 'express';
import { pinoHttp } from 'pino-http';
import { Cradle } from './container.js';
import { AppError } from './http/errors.js';
import { errorHandler } from './http/middleware/errorHandler.js';
import { requestId } from './http/middleware/requestId.js';
import { createRoutes } from './routes/index.js';

export function createApp(container: AwilixContainer<Cradle>) {
  const app = express();

  // order matters: each request goes through these from top to bottom
  app.use(requestId);
  app.use(pinoHttp({ logger: container.cradle.logger }));
  app.use(express.json());
  app.use(cookieParser());
  app.use(scopePerRequest(container));
  app.use(createRoutes(container.cradle.env));
  app.use(() => {
    throw new AppError(404, 'Not found');
  });
  app.use(errorHandler);

  return app;
}
