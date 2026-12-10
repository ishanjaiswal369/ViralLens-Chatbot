import { Request, Response } from 'express';
import { redis } from '../../config/redis.js';
import { db } from '../../database/db.js';

export async function show(req: Request, res: Response) {
  const database = await isUp(() => db.raw('SELECT 1'));
  const redisUp = await isUp(() => redis.ping());
  const ok = database && redisUp;

  res.status(ok ? 200 : 503).json({ ok, database, redis: redisUp });
}

async function isUp(ping: () => PromiseLike<unknown>) {
  try {
    await ping();
    return true;
  } catch {
    return false;
  }
}
