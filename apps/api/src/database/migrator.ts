import type { Kysely } from 'kysely';
import { Migrator } from 'kysely/migration';
import * as initial from './migrations/0001_initial.js';

// Migrations are listed here (not read from disk) so the same code works under
// tsx, vitest and the compiled build on every OS. Add new ones at the end.
const migrations = {
  '0001_initial': initial,
};

export function createMigrator<T>(db: Kysely<T>): Migrator {
  return new Migrator({ db, provider: { getMigrations: async () => migrations } });
}
