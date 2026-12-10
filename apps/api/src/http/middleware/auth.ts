import { AwilixContainer } from 'awilix';
import { NextFunction, Request, Response } from 'express';
import { Cradle } from '../../container.js';
import { AppError } from '../errors.js';

// tells TypeScript what we add to every request
declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      userId?: string;
      container: AwilixContainer<Cradle>; // added by scopePerRequest
    }
  }
}

// Put this on any route that needs a logged in user (like Laravel's auth middleware).
export function auth(req: Request, res: Response, next: NextFunction) {
  const token = req.cookies.token;
  if (!token) throw new AppError(401, 'Please log in');

  req.userId = req.container.cradle.authService.readToken(token);
  next();
}
