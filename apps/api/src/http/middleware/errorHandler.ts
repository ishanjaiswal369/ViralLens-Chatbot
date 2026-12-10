import { NextFunction, Request, Response } from 'express';
import multer from 'multer';
import { ZodError } from 'zod';
import { AppError } from '../errors.js';

// Every error in the app ends up here.
export function errorHandler(error: unknown, req: Request, res: Response, next: NextFunction) {
  // if part of the response is already sent, let Express close the connection
  if (res.headersSent) return next(error);

  let status = 500;
  let message = 'Something went wrong';

  if (error instanceof ZodError) {
    status = 400;
    message = error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join(', ');
  } else if (error instanceof multer.MulterError) {
    status = error.code === 'LIMIT_FILE_SIZE' ? 413 : 400;
    message = error.message;
  } else if (error instanceof AppError) {
    status = error.status;
    message = error.message;
  } else if (error instanceof SyntaxError && 'body' in error) {
    status = 400;
    message = 'Invalid JSON';
  } else {
    // unknown error: log the details, but do not show them to the user
    req.log.error({ err: error }, 'Unhandled error');
  }

  res.status(status).json({ error: message, requestId: req.id });
}
