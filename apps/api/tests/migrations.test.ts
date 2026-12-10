import { sql } from 'kysely';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { createDb } from '../src/database/db.js';
import { createMigrator } from '../src/database/migrator.js';

// Tests use their own empty database, so your real data is never touched.
const testUrl = new URL(process.env.DATABASE_URL!);
testUrl.pathname = '/app_test';

const mainDb = createDb(process.env.DATABASE_URL!);
const db = createDb(testUrl.toString());

beforeAll(async () => {
  await sql`DROP DATABASE IF EXISTS app_test WITH (FORCE)`.execute(mainDb);
  await sql`CREATE DATABASE app_test`.execute(mainDb);
  const { error } = await createMigrator(db).migrateToLatest();
  if (error) throw error;
});

afterAll(async () => {
  await db.destroy();
  await sql`DROP DATABASE app_test WITH (FORCE)`.execute(mainDb);
  await mainDb.destroy();
});

it('deleting a document also deletes its versions', async () => {
  const user = await db
    .insertInto('users')
    .values({ name: 'Test', email: 'test@example.test', password_hash: 'x' })
    .returning('id')
    .executeTakeFirstOrThrow();

  const document = await db
    .insertInto('documents')
    .values({ user_id: user.id, title: 'Policy', active_version_id: null })
    .returning('id')
    .executeTakeFirstOrThrow();

  await db
    .insertInto('document_versions')
    .values({
      document_id: document.id,
      user_id: user.id,
      version_no: 1,
      file_name: 'policy.pdf',
      mime_type: 'application/pdf',
      file_size: 100,
      sha256: 'abc',
      storage_path: 'policy.pdf',
      error: null,
      summary: null,
    })
    .execute();

  await db.deleteFrom('documents').where('id', '=', document.id).execute();

  const versions = await db.selectFrom('document_versions').selectAll().execute();
  expect(versions).toHaveLength(0);
});
