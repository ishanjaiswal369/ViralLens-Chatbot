import { loadEnv } from '../config/env.js';
import { createDb } from './db.js';
import { createMigrator } from './migrator.js';

const direction = process.argv[2] ?? 'up';
if (direction !== 'up' && direction !== 'down') {
  throw new Error(`Unknown direction "${direction}". Use "up" or "down".`);
}

const db = createDb(loadEnv().DATABASE_URL);
const migrator = createMigrator(db);
const { error, results = [] } = await (direction === 'up'
  ? migrator.migrateToLatest()
  : migrator.migrateDown());
await db.destroy();

for (const result of results) {
  console.log(`${result.direction} ${result.migrationName}: ${result.status}`);
}
if (error) {
  console.error(error);
  process.exit(1);
}
if (results.length === 0) console.log('Nothing to migrate.');
