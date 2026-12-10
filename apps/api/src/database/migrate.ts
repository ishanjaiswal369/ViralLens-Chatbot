// Run with: pnpm migrate   or   pnpm migrate:down
import { db } from './db.js';

const [, done] = process.argv[2] === 'down' ? await db.migrate.down() : await db.migrate.latest();

console.log('Migrated:', done);
await db.destroy();
