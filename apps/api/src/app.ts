import cookieParser from 'cookie-parser';
import express from 'express';
import { pinoHttp } from 'pino-http';
import { logger } from './config/logger.js';
import './database/db.js'; // connects the models to the database
import { AppError } from './http/errors.js';
import { errorHandler } from './http/middleware/errorHandler.js';
import { requestId } from './http/middleware/requestId.js';
import { createRoutes } from './routes/index.js';

export function createApp() {
  const app = express();

  // order matters: each request goes through these from top to bottom
  app.use(requestId);
  app.use(pinoHttp({ logger }));
  app.use(express.json());
  app.use(cookieParser());
  app.use(createRoutes());
  app.use(() => {
    throw new AppError(404, 'Not found');
  });
  app.use(errorHandler);

  return app;
}
