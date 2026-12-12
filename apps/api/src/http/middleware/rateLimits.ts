// How often one client may call a route. Counted in memory, so a restart resets it.
import { rateLimit } from 'express-rate-limit';

// Stops password guessing: 10 tries per 15 minutes from one IP address.
export function authRateLimit() {
  return rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 10,
    message: { error: 'Too many attempts, try again later' },
  });
}

// Every upload is processed by the models: 30 per hour for each user.
// Put it after "auth", because it needs req.userId.
export function uploadRateLimit() {
  return rateLimit({
    windowMs: 60 * 60 * 1000,
    limit: 30,
    keyGenerator: (req) => req.userId!,
    message: { error: 'Too many uploads, try again later' },
  });
}

// Every question costs a model call: 20 per minute for each user.
// Put it after "auth", because it needs req.userId.
export function chatRateLimit() {
  return rateLimit({
    windowMs: 60 * 1000,
    limit: 20,
    keyGenerator: (req) => req.userId!,
    message: { error: 'Too many questions, wait a minute' },
  });
}
