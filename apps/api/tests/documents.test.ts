import { existsSync } from 'node:fs';
import { readdir, readFile, rm } from 'node:fs/promises';
import path from 'node:path';
import { Express } from 'express';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/app.js';
import { addDocumentJob } from '../src/jobs/documents.js';
import { Chunk } from '../src/models/Chunk.js';
import { Document } from '../src/models/Document.js';
import { DocumentVersion } from '../src/models/DocumentVersion.js';
import { Message } from '../src/models/Message.js';
import { MessageSource } from '../src/models/MessageSource.js';
import { createTestDb, dropTestDb } from './testDb.js';

// runs before the imports below: use a separate database
vi.hoisted(() => {
  process.env.DATABASE_URL = process.env.DATABASE_URL!.replace(/\/[^/]*$/, '/test_documents');
  process.env.STORAGE_DIR = 'storage/test-uploads';
  process.env.MAX_UPLOAD_MB = '1';
});

// a fake queue, so tests do not send jobs to your real Redis
vi.mock('../src/jobs/documents.js', () => ({ addDocumentJob: vi.fn() }));

const pdf = Buffer.from('%PDF-1.4\n1 0 obj << >> endobj\n%%EOF');
const png = Buffer.from('89504e470d0a1a0a0000000d49484452', 'hex');
const storageDir = 'storage/test-uploads';

let app: Express;
let alice: ReturnType<typeof request.agent>;
let bob: ReturnType<typeof request.agent>;

beforeAll(async () => {
  await createTestDb();
  app = createApp();

  alice = request.agent(app);
  bob = request.agent(app);
  await alice
    .post('/auth/register')
    .send({ email: 'alice@example.test', password: 'password-123' });
  await bob.post('/auth/register').send({ email: 'bob@example.test', password: 'password-123' });
});

afterAll(async () => {
  await dropTestDb();
  await rm(storageDir, { recursive: true, force: true });
});

const upload = (data: Buffer, fileName: string) =>
  alice.post('/documents').attach('file', data, fileName);

// where a version's file is on disk
async function filePath(versionId: string) {
  const version = await DocumentVersion.query().findById(versionId);
  return path.join(storageDir, version!.storage_path);
}

describe('POST /documents', () => {
  it('saves the file, creates version 1 and queues a job', async () => {
    const response = await upload(pdf, 'policy.pdf');

    expect(response.status).toBe(201);
    expect(response.body.document.title).toBe('policy.pdf');
    const [version] = response.body.document.versions;
    expect(version).toMatchObject({
      version_no: 1,
      status: 'pending',
      mime_type: 'application/pdf',
    });
    expect(version.sha256).toHaveLength(64);
    expect(version.storage_path).toBeUndefined();
    expect(existsSync(await filePath(version.id))).toBe(true);
    expect(addDocumentJob).toHaveBeenCalledWith(version.id);
  });

  it.each([
    ['notes.txt', 'text/plain'],
    ['notes.md', 'text/markdown'],
  ])('accepts %s', async (fileName, mimeType) => {
    const response = await upload(Buffer.from('# Refund policy'), fileName);

    expect(response.status).toBe(201);
    expect(response.body.document.versions[0].mime_type).toBe(mimeType);
  });

  it('accepts a docx file', async () => {
    const docx = await readFile(new URL('./fixtures/sample.docx', import.meta.url));
    const response = await upload(docx, 'sample.docx');

    expect(response.status).toBe(201);
    expect(response.body.document.versions[0].mime_type).toContain('wordprocessingml');
  });

  it('checks the content, not the file name', async () => {
    expect((await upload(png, 'picture.pdf')).status).toBe(415);
    expect((await upload(png, 'picture.txt')).status).toBe(415);
    expect((await upload(Buffer.from('just text'), 'fake.pdf')).status).toBe(415);
  });

  it('rejects a file over the size limit', async () => {
    const big = Buffer.alloc(1024 * 1024 + 1, 'a');
    expect((await upload(big, 'big.txt')).status).toBe(413);
  });

  it('removes the stored file if saving to the database fails', async () => {
    const countFiles = async () =>
      (await readdir(storageDir, { recursive: true, withFileTypes: true })).filter((f) =>
        f.isFile(),
      ).length;
    const before = await countFiles();
    vi.spyOn(Document, 'transaction').mockRejectedValueOnce(new Error('database down'));

    expect((await upload(pdf, 'lost.pdf')).status).toBe(500);
    expect(await countFiles()).toBe(before);
  });

  it('rejects a request without a file', async () => {
    expect((await alice.post('/documents')).status).toBe(400);
  });

  it('needs login', async () => {
    expect((await request(app).get('/documents')).status).toBe(401);
  });
});

describe('versions and delete', () => {
  it('adds version 2 to the same document', async () => {
    const { document } = (await upload(pdf, 'terms.pdf')).body;

    const response = await alice
      .post(`/documents/${document.id}/versions`)
      .attach('file', pdf, 'terms-new.pdf');

    expect(response.status).toBe(201);
    expect(response.body.document.title).toBe('terms.pdf');
    expect(response.body.document.versions.map((v: DocumentVersion) => v.version_no)).toEqual([
      2, 1,
    ]);
  });

  it('delete removes versions, chunks, message sources and files', async () => {
    const { document } = (await upload(pdf, 'old.pdf')).body;
    const versionId = document.versions[0].id;
    const file = await filePath(versionId);

    // pretend the worker made a chunk and an answer used it
    const chunk = await Chunk.query().insert({
      version_id: versionId,
      content: 'refund in 7 days',
      embedding: `[${new Array(768).fill(0.1).join(',')}]`,
    });
    const { user } = (await alice.get('/auth/me')).body;
    const message = await Message.query().insert({
      user_id: user.id,
      role: 'assistant',
      content: '7 days [1]',
    });
    await MessageSource.query().insert({ message_id: message.id, chunk_id: chunk.id, number: 1 });

    const response = await alice.delete(`/documents/${document.id}`);

    expect(response.status).toBe(204);
    expect((await alice.get(`/documents/${document.id}`)).status).toBe(404);
    expect(await DocumentVersion.query().where('document_id', document.id)).toHaveLength(0);
    expect(await Chunk.query()).toHaveLength(0);
    expect(await MessageSource.query()).toHaveLength(0);
    expect(existsSync(file)).toBe(false);
  });
});

describe("another user's documents", () => {
  it('are hidden from the list and give 404 everywhere', async () => {
    const { document } = (await upload(pdf, 'private.pdf')).body;
    const url = `/documents/${document.id}`;

    expect((await bob.get('/documents')).body.documents).toEqual([]);
    expect((await bob.get(url)).status).toBe(404);
    expect((await bob.delete(url)).status).toBe(404);
    expect((await bob.post(`${url}/versions`).attach('file', pdf, 'x.pdf')).status).toBe(404);

    // and nothing changed for the owner
    const mine = await alice.get(url);
    expect(mine.status).toBe(200);
    expect(mine.body.document.versions).toHaveLength(1);
  });

  it('gives 404 for an id that is not a uuid', async () => {
    expect((await alice.get('/documents/abc')).status).toBe(404);
  });
});

describe('upload limit', () => {
  it('stops one user after 30 uploads an hour, without affecting others', async () => {
    const newUser = request.agent(app);
    await newUser
      .post('/auth/register')
      .send({ email: 'busy@example.test', password: 'password-123' });
    const send = (agent: typeof alice) => agent.post('/documents'); // no file: counted anyway

    for (let i = 0; i < 30; i++) expect((await send(newUser)).status).toBe(400);

    expect((await send(newUser)).status).toBe(429);
    expect((await send(bob)).status).toBe(400);
  });
});
