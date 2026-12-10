import { Kysely, PostgresDialect } from 'kysely';
import pg from 'pg';
import { Database } from './types.js';

export function createDb(databaseUrl: string) {
  const pool = new pg.Pool({ connectionString: databaseUrl, connectionTimeoutMillis: 3000 });
  return new Kysely<Database>({ dialect: new PostgresDialect({ pool }) });
}
