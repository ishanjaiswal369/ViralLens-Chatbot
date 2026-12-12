// Uploading, listing and deleting documents.
// Every query filters by userId, so users never see each other's documents.
import { isUtf8 } from 'node:buffer';
import { createHash, randomUUID } from 'node:crypto';
import path from 'node:path';
import { fileTypeFromBuffer } from 'file-type';
import { Knex } from 'knex';
import { UniqueViolationError } from 'objection';
import { AppError } from '../http/errors.js';
import { addDocumentJob } from '../jobs/documents.js';
import { Chunk } from '../models/Chunk.js';
import { Document } from '../models/Document.js';
import { DocumentVersion } from '../models/DocumentVersion.js';
import { Message } from '../models/Message.js';
import { MessageSource } from '../models/MessageSource.js';
import { storage } from '../providers/storage.js';

function userDocuments(userId: string) {
  return Document.query()
    .where('user_id', userId)
    .withGraphFetched('versions')
    .modifyGraph('versions', (query) => {
      query.orderBy('version_no', 'desc'); // newest first
    });
}

export function list(userId: string) {
  return userDocuments(userId).orderBy('created_at', 'desc');
}

export async function get(userId: string, id: string) {
  const document = await userDocuments(userId).findById(id);
  // another user's document also gives 404, so nobody learns that it exists
  if (!document) throw new AppError(404, 'Document not found');
  return document;
}

export async function upload(userId: string, file: Express.Multer.File) {
  const documentId = randomUUID();
  const version = await saveFile(userId, documentId, 1, file);

  try {
    // saves the document and its first version together, or nothing at all
    await Document.transaction(async (trx) => {
      await Document.query(trx).insert({
        id: documentId,
        user_id: userId,
        title: file.originalname,
      });
      await DocumentVersion.query(trx).insert(version);
    });
  } catch (error) {
    await storage.delete(version.storage_path); // do not leave an unused file behind
    throw error;
  }
  await queueVersion(version.id);

  return get(userId, documentId);
}

export async function uploadNewVersion(
  userId: string,
  documentId: string,
  file: Express.Multer.File,
) {
  const document = await get(userId, documentId); // 404 if it is not yours
  const nextNumber = document.versions![0]!.version_no + 1; // newest is first
  const version = await saveFile(userId, documentId, nextNumber, file);

  try {
    await DocumentVersion.query().insert(version);
  } catch (error) {
    await storage.delete(version.storage_path);
    // two uploads at the same time got the same number
    if (error instanceof UniqueViolationError) {
      throw new AppError(409, 'Another upload is in progress, try again');
    }
    throw error;
  }
  await queueVersion(version.id);

  return get(userId, documentId);
}

export async function remove(userId: string, documentId: string) {
  await get(userId, documentId); // 404 if it is not yours
  await Document.transaction(async (trx) => {
    await deleteChatAbout(documentId, userId, trx);
    // the database also deletes its versions, chunks and message sources
    await Document.query(trx).delete().where({ id: documentId, user_id: userId });
  });
  await storage.delete(`${userId}/${documentId}`);
}

// Answers that used this document are deleted too, with the questions they answered,
// so nothing taken from the document stays in the chat history.
async function deleteChatAbout(documentId: string, userId: string, trx: Knex.Transaction) {
  const usedChunks = Chunk.query(trx)
    .select('chunks.id')
    .join('document_versions', 'document_versions.id', 'chunks.version_id')
    .where('document_versions.document_id', documentId);
  const answers = await Message.query(trx)
    .where('user_id', userId)
    .whereIn('id', MessageSource.query(trx).select('message_id').whereIn('chunk_id', usedChunks));

  const ids = answers.map((answer) => answer.id);
  for (const answer of answers) {
    // the question is the user's message just before the answer
    const question = await Message.query(trx)
      .where({ user_id: userId, role: 'user' })
      .where('created_at', '<', answer.created_at)
      .orderBy('created_at', 'desc')
      .first();
    if (question) ids.push(question.id);
  }
  await Message.query(trx).delete().whereIn('id', ids);
}

// checks the file, writes it to storage and returns the new version's details
async function saveFile(
  userId: string,
  documentId: string,
  versionNumber: number,
  file: Express.Multer.File,
) {
  const mimeType = await detectMimeType(file.buffer, file.originalname);
  if (!mimeType) throw new AppError(415, 'Only PDF, DOCX, TXT and MD files are allowed');

  const id = randomUUID();
  // built only from our own ids, never from the file name the user sent
  const storagePath = `${userId}/${documentId}/${id}`;
  await storage.save(storagePath, file.buffer);

  return {
    id,
    document_id: documentId,
    version_no: versionNumber,
    mime_type: mimeType,
    sha256: createHash('sha256').update(file.buffer).digest('hex'),
    storage_path: storagePath,
  };
}

// Finds the real type of a file by looking inside it, not by trusting its name.
// Returns undefined if we do not accept the file.
async function detectMimeType(data: Buffer, fileName: string) {
  const found = await fileTypeFromBuffer(data);
  if (found) {
    const allowed = [
      'application/pdf',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document', // .docx
    ];
    return allowed.includes(found.mime) ? found.mime : undefined;
  }

  // text files have no signature: check the name AND that the content is really text
  const extension = path.extname(fileName).toLowerCase();
  const isText = isUtf8(data) && !data.includes(0);
  if (isText && extension === '.txt') return 'text/plain';
  if (isText && extension === '.md') return 'text/markdown';

  return undefined;
}

async function queueVersion(versionId: string) {
  try {
    await addDocumentJob(versionId);
  } catch {
    await DocumentVersion.query()
      .findById(versionId)
      .patch({ status: 'failed', error: 'Could not queue for processing' });
  }
}
