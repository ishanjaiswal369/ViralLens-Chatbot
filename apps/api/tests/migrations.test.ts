import { afterAll, beforeAll, expect, it } from 'vitest';
import { createDb } from '../src/database/db.js';
import { migrationConfig } from '../src/database/migrator.js';
import { Document } from '../src/models/Document.js';
import { DocumentVersion } from '../src/models/DocumentVersion.js';
import { User } from '../src/models/User.js';

// Tests use their own empty database, so your real data is never touched.
const testUrl = new URL(process.env.DATABASE_URL!);
testUrl.pathname = '/app_test';

const mainDb = createDb(process.env.DATABASE_URL!);
// created last, so the models use the test database
const db = createDb(testUrl.toString());

beforeAll(async () => {
  await mainDb.raw('DROP DATABASE IF EXISTS app_test WITH (FORCE)');
  await mainDb.raw('CREATE DATABASE app_test');
  await db.migrate.latest(migrationConfig);
});

afterAll(async () => {
  await db.destroy();
  await mainDb.raw('DROP DATABASE app_test WITH (FORCE)');
  await mainDb.destroy();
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
