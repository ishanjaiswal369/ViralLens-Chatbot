import { randomUUID } from 'node:crypto';
import { rm } from 'node:fs/promises';
import { afterAll, beforeAll, expect, it, vi } from 'vitest';
import { Chunk } from '../src/models/Chunk.js';
import { Document } from '../src/models/Document.js';
import { DocumentVersion } from '../src/models/DocumentVersion.js';
import { User } from '../src/models/User.js';
import { askLLM } from '../src/providers/llm.js';
import { storage } from '../src/providers/storage.js';
import { processVersion } from '../src/services/ingestionService.js';
import { createTestDb, dropTestDb } from './testDb.js';

// runs before the imports above: use a separate database and folder
vi.hoisted(() => {
  process.env.DATABASE_URL = process.env.DATABASE_URL!.replace(/\/[^/]*$/, '/test_ingestion');
  process.env.STORAGE_DIR = 'storage/test-ingestion';
});

// fake models: tests must not download anything or call the internet
vi.mock('../src/providers/embeddings.js', () => ({
  embed: async (texts: string[]) => texts.map(() => new Array(768).fill(0.1)),
}));
vi.mock('../src/providers/llm.js', () => ({ askLLM: vi.fn(async () => 'A short summary') }));

let userId: string;

beforeAll(async () => {
  await createTestDb();
  userId = (await User.query().insert({ email: 'a@example.test', password_hash: 'x' })).id;
});

afterAll(async () => {
  await dropTestDb();
  await rm('storage/test-ingestion', { recursive: true, force: true });
});

const newDocument = () => Document.query().insert({ user_id: userId, title: 'Policy' });

async function newVersion(documentId: string, versionNumber: number, text: string) {
  const path = `${userId}/${documentId}/${randomUUID()}`;
  await storage.save(path, Buffer.from(text));
  return DocumentVersion.query().insert({
    document_id: documentId,
    version_no: versionNumber,
    mime_type: 'text/plain',
    sha256: 'x',
    storage_path: path,
  });
}

const reload = {
  document: (id: string) => Document.query().findById(id),
  version: (id: string) => DocumentVersion.query().findById(id),
  chunks: (versionId: string) => Chunk.query().where('version_id', versionId),
};

it('makes the version ready and active, and running it twice adds nothing', async () => {
  const document = await newDocument();
  const version = await newVersion(document.id, 1, 'Refunds in 7 days.');

  await processVersion(version.id);
  await processVersion(version.id);

  expect(await reload.version(version.id)).toMatchObject({
    status: 'ready',
    summary: 'A short summary',
  });
  expect((await reload.document(document.id))?.active_version_id).toBe(version.id);
  expect(await reload.chunks(version.id)).toHaveLength(1);
});

it('a failed new version keeps the old one active', async () => {
  const document = await newDocument();
  const first = await newVersion(document.id, 1, 'Refunds in 7 days.');
  const broken = await newVersion(document.id, 2, '   ');
  await processVersion(first.id);

  await expect(processVersion(broken.id)).rejects.toThrow(/No text found/);

  expect(await reload.version(broken.id)).toMatchObject({
    status: 'failed',
    error: expect.stringContaining('No text found'),
  });
  expect((await reload.document(document.id))?.active_version_id).toBe(first.id);
});

it('an older version that finishes late does not replace a newer one', async () => {
  const document = await newDocument();
  const older = await newVersion(document.id, 1, 'Old text.');
  const newer = await newVersion(document.id, 2, 'New text.');

  await processVersion(newer.id);
  await processVersion(older.id);

  expect((await reload.document(document.id))?.active_version_id).toBe(newer.id);
});

it('still becomes ready when the summary fails', async () => {
  vi.mocked(askLLM).mockRejectedValueOnce(new Error('no key'));
  const document = await newDocument();
  const version = await newVersion(document.id, 1, 'Refunds in 7 days.');

  await processVersion(version.id);

  expect(await reload.version(version.id)).toMatchObject({ status: 'ready', summary: null });
});

it('ignores a job for a deleted version', async () => {
  await expect(processVersion(randomUUID())).resolves.toBeUndefined();
});
