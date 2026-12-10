// Run with: pnpm migrate   or   pnpm migrate:down
import { loadEnv } from '../config/env.js';
import { createDb } from './db.js';
import { migrationConfig } from './migrator.js';

const db = createDb(loadEnv().DATABASE_URL);

const [, done] =
  process.argv[2] === 'down'
    ? await db.migrate.down(migrationConfig)
    : await db.migrate.latest(migrationConfig);

console.log('Migrated:', done);
await db.destroy();
