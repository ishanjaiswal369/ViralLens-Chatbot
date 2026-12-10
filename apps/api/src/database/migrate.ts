// Run with: pnpm migrate   or   pnpm migrate:down
import { loadEnv } from '../config/env.js';
import { createDb } from './db.js';
import { createMigrator } from './migrator.js';

const db = createDb(loadEnv().DATABASE_URL);
const migrator = createMigrator(db);

const isDown = process.argv[2] === 'down';
const { error, results } = isDown ? await migrator.migrateDown() : await migrator.migrateToLatest();

console.log(results);
await db.destroy();

if (error) {
  console.error(error);
  process.exit(1);
}
