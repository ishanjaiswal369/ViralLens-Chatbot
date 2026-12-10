import { afterAll, beforeAll, expect, it, vi } from 'vitest';
import { Document } from '../src/models/Document.js';
import { DocumentVersion } from '../src/models/DocumentVersion.js';
import { User } from '../src/models/User.js';
import { createTestDb, dropTestDb } from './testDb.js';

// runs before the imports below: use a separate database
vi.hoisted(() => {
  process.env.DATABASE_URL = process.env.DATABASE_URL!.replace(/\/[^/]*$/, '/test_migrations');
});

beforeAll(createTestDb);
afterAll(dropTestDb);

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
