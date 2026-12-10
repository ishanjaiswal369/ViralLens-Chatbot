import knex, { Knex } from 'knex';
import { Model } from 'objection';
import { env } from '../config/env.js';
import * as initial from './migrations/0001_initial.js';

// add every new migration file to this list
const migrations: Record<string, Knex.Migration> = {
  '0001_initial': initial,
};

export const db = knex({
  client: 'pg',
  connection: env.DATABASE_URL,
  // min 0: close idle connections. Give up after 3 seconds if the database is down.
  pool: { min: 0, max: 10 },
  acquireConnectionTimeout: 3000,
  // tells Knex where to find the migrations
  migrations: {
    migrationSource: {
      getMigrations: async () => Object.keys(migrations),
      getMigrationName: (name: string) => name,
      getMigration: async (name: string) => migrations[name]!,
    },
  },
});

// tell all models to use this connection
Model.knex(db);
