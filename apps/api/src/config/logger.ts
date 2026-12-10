import { pino } from 'pino';

export function createLogger(level: string) {
  return pino({
    level,
    // never write cookies or tokens into the logs
    redact: ['req.headers.cookie', 'req.headers.authorization', 'res.headers["set-cookie"]'],
  });
}
