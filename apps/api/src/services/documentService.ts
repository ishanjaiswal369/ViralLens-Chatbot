import { createHash, randomUUID } from 'node:crypto';
import { UniqueViolationError } from 'objection';
import { AppError } from '../http/errors.js';
import { addDocumentJob } from '../jobs/documents.js';
import { storage } from '../providers/storage.js';
import * as documents from '../repositories/documentRepository.js';
import { detectMimeType } from './fileType.js';

export function list(userId: string) {
  return documents.listForUser(userId);
}

export async function get(userId: string, id: string) {
  const document = await documents.findForUser(userId, id);
  // another user's document also gives 404, so nobody learns that it exists
  if (!document) throw new AppError(404, 'Document not found');
  return document;
}

export async function upload(userId: string, file: Express.Multer.File) {
  const documentId = randomUUID();
  const version = await saveFile(userId, documentId, 1, file);

  try {
    await documents.create(userId, documentId, file.originalname, version);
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
  const document = await get(userId, documentId);
  const nextNumber = document.versions![0]!.version_no + 1; // newest is first
  const version = await saveFile(userId, documentId, nextNumber, file);

  try {
    await documents.addVersion(documentId, version);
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
  await documents.remove(userId, documentId);
  await storage.delete(`${userId}/${documentId}`);
}

// checks the file, writes it to storage and returns the new version's details
async function saveFile(
  userId: string,
  documentId: string,
  versionNumber: number,
  file: Express.Multer.File,
): Promise<documents.NewVersion> {
  const mimeType = await detectMimeType(file.buffer, file.originalname);
  if (!mimeType) throw new AppError(415, 'Only PDF, DOCX, TXT and MD files are allowed');

  const id = randomUUID();
  // built only from our own ids, never from the file name the user sent
  const storagePath = `${userId}/${documentId}/${id}`;
  await storage.save(storagePath, file.buffer);

  return {
    id,
    version_no: versionNumber,
    mime_type: mimeType,
    sha256: createHash('sha256').update(file.buffer).digest('hex'),
    storage_path: storagePath,
  };
}

async function queueVersion(versionId: string) {
  try {
    await addDocumentJob(versionId);
  } catch {
    await documents.markVersionFailed(versionId, 'Could not queue for processing');
  }
}
