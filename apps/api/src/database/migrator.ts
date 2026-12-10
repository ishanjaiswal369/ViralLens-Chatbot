import { Kysely } from 'kysely';
import { Migrator } from 'kysely/migration';
import * as initial from './migrations/0001_initial.js';

export function createMigrator(db: Kysely<any>) {
  return new Migrator({
    db,
    provider: {
      // add every new migration file to this list
      getMigrations: async () => ({ '0001_initial': initial }),
    },
  });
}
