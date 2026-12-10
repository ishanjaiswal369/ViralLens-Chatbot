import knex from 'knex';
import { Model } from 'objection';

export function createDb(databaseUrl: string) {
  const db = knex({
    client: 'pg',
    connection: databaseUrl,
    // min 0: close idle connections. Give up after 3 seconds if the database is down.
    pool: { min: 0, max: 10 },
    acquireConnectionTimeout: 3000,
  });

  // tell all models to use this connection
  Model.knex(db);

  return db;
}
