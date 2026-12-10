import { type Kysely, sql } from 'kysely';
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createDb } from '../src/database/db.js';
import { createMigrator } from '../src/database/migrator.js';
import type { Database } from '../src/database/types.js';

const baseUrl = process.env['DATABASE_URL'];
if (!baseUrl) throw new Error('DATABASE_URL is required (copy .env.example to .env)');

// A throwaway database, so tests never touch development data.
const testDbName = `test_migrations_${process.pid}`;
const testUrl = new URL(baseUrl);
testUrl.pathname = `/${testDbName}`;

async function admin(statement: string): Promise<void> {
  const client = new pg.Client({ connectionString: baseUrl });
  await client.connect();
  await client.query(statement);
  await client.end();
}

const embedding = `[${new Array(768).fill(0.1).join(',')}]`;
let db: Kysely<Database>;

async function createUser(email: string) {
  const { id } = await db
    .insertInto('users')
    .values({ name: 'Test', email, password_hash: 'x' })
    .returning('id')
    .executeTakeFirstOrThrow();
  return id;
}

async function createDocumentWithCitation(userId: string) {
  const document = await db
    .insertInto('documents')
    .values({ user_id: userId, title: 'Doc', active_version_id: null })
    .returning('id')
    .executeTakeFirstOrThrow();
  const version = await db
    .insertInto('document_versions')
    .values({
      document_id: document.id,
      user_id: userId,
      version_no: 1,
      original_filename: 'a.pdf',
      mime_type: 'application/pdf',
      size_bytes: 1,
      sha256: 'a'.repeat(64),
      storage_key: 'k',
      error: null,
      summary: null,
      page_count: 1,
    })
    .returning('id')
    .executeTakeFirstOrThrow();
  await db
    .updateTable('documents')
    .set({ active_version_id: version.id })
    .where('id', '=', document.id)
    .execute();
  const chunk = await db
    .insertInto('chunks')
    .values({
      version_id: version.id,
      document_id: document.id,
      user_id: userId,
      chunk_index: 0,
      page_start: 1,
      page_end: 1,
      content: 'refund policy',
      token_count: 2,
      embedding,
    })
    .returning('id')
    .executeTakeFirstOrThrow();
  const conversation = await db
    .insertInto('conversations')
    .values({ user_id: userId, title: null })
    .returning('id')
    .executeTakeFirstOrThrow();
  const message = await db
    .insertInto('messages')
    .values({
      conversation_id: conversation.id,
      user_id: userId,
      role: 'assistant',
      content: 'Answer [1]',
    })
    .returning('id')
    .executeTakeFirstOrThrow();
  await db
    .insertInto('message_citations')
    .values({ message_id: message.id, chunk_id: chunk.id, user_id: userId, marker: 1 })
    .execute();

  return { documentId: document.id, versionId: version.id };
}

beforeAll(async () => {
  await admin(`CREATE DATABASE ${testDbName}`);
  db = createDb(testUrl.toString());
  const { error } = await createMigrator(db).migrateToLatest();
  if (error) throw error;
});

afterAll(async () => {
  await db?.destroy();
  await admin(`DROP DATABASE IF EXISTS ${testDbName} WITH (FORCE)`);
});

describe('initial migration', () => {
  it('rejects a duplicate email regardless of case', async () => {
    await createUser('same@example.test');
    await expect(createUser('SAME@example.test')).rejects.toThrow(/users_email_unique/);
  });

  it('rejects a version owned by a different user than its document', async () => {
    const owner = await createUser('owner@example.test');
    const other = await createUser('other@example.test');
    const { documentId } = await createDocumentWithCitation(owner);

    await expect(
      sql`
        INSERT INTO document_versions
          (document_id, user_id, version_no, original_filename, mime_type,
           size_bytes, sha256, storage_key)
        VALUES (${documentId}, ${other}, 2, 'b.pdf', 'application/pdf', 1,
                ${'b'.repeat(64)}, 'k2')
      `.execute(db),
    ).rejects.toThrow(/document_versions_document_fk/);
  });

  it('keeps the document when its active version is deleted', async () => {
    const userId = await createUser('active@example.test');
    const { documentId, versionId } = await createDocumentWithCitation(userId);

    await db.deleteFrom('document_versions').where('id', '=', versionId).execute();

    const document = await db
      .selectFrom('documents')
      .select('active_version_id')
      .where('id', '=', documentId)
      .executeTakeFirstOrThrow();
    expect(document.active_version_id).toBeNull();
  });

  it('removes versions, chunks and citations with the document, keeping messages', async () => {
    const userId = await createUser('cascade@example.test');
    const { documentId } = await createDocumentWithCitation(userId);

    await db.deleteFrom('documents').where('id', '=', documentId).execute();

    for (const table of ['document_versions', 'chunks', 'message_citations'] as const) {
      const rows = await db.selectFrom(table).selectAll().where('user_id', '=', userId).execute();
      expect(rows, table).toHaveLength(0);
    }
    const messages = await db
      .selectFrom('messages')
      .selectAll()
      .where('user_id', '=', userId)
      .execute();
    expect(messages).toHaveLength(1);
  });

  it('can be rolled back and applied again', async () => {
    const migrator = createMigrator(db);
    expect((await migrator.migrateDown()).error).toBeUndefined();
    expect((await migrator.migrateToLatest()).error).toBeUndefined();
  });
});
