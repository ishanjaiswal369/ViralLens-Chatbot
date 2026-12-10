import { Knex } from 'knex';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { createDb } from '../src/database/db.js';
import { Document } from '../src/models/Document.js';
import { DocumentVersion } from '../src/models/DocumentVersion.js';
import { User } from '../src/models/User.js';
import { createTestDb } from './testDb.js';

let testDb: Awaited<ReturnType<typeof createTestDb>>;
let db: Knex;

beforeAll(async () => {
  testDb = await createTestDb('test_migrations');
  db = createDb(testDb.url);
});

afterAll(async () => {
  await db.destroy();
  await testDb.drop();
});

it('loads relationships and deletes versions with their document', async () => {
  const user = await User.query().insert({ email: 'test@example.test', password_hash: 'x' });
  const document = await Document.query().insert({ user_id: user.id, title: 'Policy' });
  await DocumentVersion.query().insert({
    document_id: document.id,
    version_no: 1,
    mime_type: 'application/pdf',
    sha256: 'abc',
    storage_path: 'policy.pdf',
  });

  const found = await Document.query().findById(document.id).withGraphFetched('[user, versions]');
  expect(found?.user?.email).toBe('test@example.test');
  expect(found?.versions).toHaveLength(1);

  await Document.query().deleteById(document.id);
  expect(await DocumentVersion.query()).toHaveLength(0);
});
