import { randomUUID } from 'node:crypto';
import { NextFunction, Request, Response } from 'express';

// Gives every request an id, so one request can be found in the logs.
export function requestId(req: Request, res: Response, next: NextFunction) {
  req.id = randomUUID();
  res.setHeader('x-request-id', req.id);
  next();
}
