import { sql } from 'kysely';
import { Cradle } from '../container.js';

export class HealthService {
  private db: Cradle['db'];
  private redis: Cradle['redis'];

  constructor({ db, redis }: Cradle) {
    this.db = db;
    this.redis = redis;
  }

  async check() {
    const database = await this.isUp(() => sql`SELECT 1`.execute(this.db));
    const redis = await this.isUp(() => this.redis.ping());
    return { ok: database && redis, database, redis };
  }

  private async isUp(ping: () => Promise<unknown>) {
    try {
      await ping();
      return true;
    } catch {
      return false;
    }
  }
}
