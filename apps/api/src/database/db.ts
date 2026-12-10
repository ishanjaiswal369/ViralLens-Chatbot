import { Kysely, PostgresDialect } from 'kysely';
import pg from 'pg';
import { Database } from './types.js';

export function createDb(databaseUrl: string) {
  const pool = new pg.Pool({ connectionString: databaseUrl });
  return new Kysely<Database>({ dialect: new PostgresDialect({ pool }) });
}
