import { rateLimit } from 'express-rate-limit';

// Stops password guessing: 10 tries per 15 minutes from one IP address.
export function authRateLimit() {
  return rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 10,
    message: { error: 'Too many attempts, try again later' },
  });
}
