import { randomUUID } from 'node:crypto';
import cookieParser from 'cookie-parser';
import express from 'express';
import { pinoHttp } from 'pino-http';
import { env } from './config/env.js';
import { logger } from './config/logger.js';
import './database/db.js'; // connects the models to the database
import { AppError } from './http/errors.js';
import { errorHandler } from './http/middleware/errorHandler.js';
import { createRoutes } from './routes/index.js';

export function createApp() {
  const app = express();

  // In production one proxy (Caddy) sits in front of the app. Trust it, so request.ip is
  // the address of the caller and not the address of the proxy.
  if (env.NODE_ENV === 'production') app.set('trust proxy', 1);

  // order matters: each request goes through these from top to bottom
  app.use((req, res, next) => {
    // every request gets an id, so it can be found in the logs
    req.id = randomUUID();
    res.setHeader('x-request-id', req.id);
    next();
  });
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
