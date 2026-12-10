// Makes an empty database for one test file, so your real data is never touched.
import knex from 'knex';
import { createDb } from '../src/database/db.js';
import { migrationConfig } from '../src/database/migrator.js';

export async function createTestDb(name: string) {
  const main = knex({ client: 'pg', connection: process.env.DATABASE_URL, pool: { min: 0 } });
  await main.raw(`DROP DATABASE IF EXISTS ${name} WITH (FORCE)`);
  await main.raw(`CREATE DATABASE ${name}`);

  const url = new URL(process.env.DATABASE_URL!);
  url.pathname = `/${name}`;

  const db = createDb(url.toString());
  await db.migrate.latest(migrationConfig);
  await db.destroy();

  return {
    url: url.toString(),
    drop: async () => {
      await main.raw(`DROP DATABASE ${name} WITH (FORCE)`);
      await main.destroy();
    },
  };
}
