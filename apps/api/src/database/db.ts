import knex from 'knex';
import { Model } from 'objection';
import { env } from '../config/env.js';

export const db = knex({
  client: 'pg',
  connection: env.DATABASE_URL,
  // min 0: close idle connections. Give up after 3 seconds if the database is down.
  pool: { min: 0, max: 10 },
  acquireConnectionTimeout: 3000,
});

// tell all models to use this connection
Model.knex(db);
