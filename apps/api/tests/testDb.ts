// Each test file uses its own empty database, so your real data is never touched.
// The test file first points DATABASE_URL at a database named test_something.
import knex from 'knex';
import { db } from '../src/database/db.js';
import { migrationConfig } from '../src/database/migrator.js';

async function runOnServer(statement: (name: string) => string) {
  const url = new URL(process.env.DATABASE_URL!);
  const name = url.pathname.slice(1);
  // safety: never drop your real database
  if (!name.startsWith('test_')) throw new Error(`Not a test database: ${name}`);

  url.pathname = '/postgres';
  const server = knex({ client: 'pg', connection: url.toString(), pool: { min: 0 } });
  await server.raw(statement(name));
  await server.destroy();
}

export async function createTestDb() {
  await runOnServer((name) => `DROP DATABASE IF EXISTS ${name} WITH (FORCE)`);
  await runOnServer((name) => `CREATE DATABASE ${name}`);
  await db.migrate.latest(migrationConfig);
}

export async function dropTestDb() {
  await db.destroy();
  await runOnServer((name) => `DROP DATABASE ${name} WITH (FORCE)`);
}
