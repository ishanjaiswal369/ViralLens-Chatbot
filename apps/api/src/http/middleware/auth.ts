import { NextFunction, Request, Response } from 'express';
import { readToken } from '../../services/authService.js';
import { AppError } from '../errors.js';

// lets us write req.userId anywhere
declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      userId?: string;
    }
  }
}

// Put this on any route that needs a logged in user (like Laravel's auth middleware).
export function auth(req: Request, res: Response, next: NextFunction) {
  const token = req.cookies.token;
  if (!token) throw new AppError(401, 'Please log in');

  req.userId = readToken(token);
  next();
}
