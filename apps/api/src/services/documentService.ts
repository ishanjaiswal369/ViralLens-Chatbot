import { createHash, randomUUID } from 'node:crypto';
import { UniqueViolationError } from 'objection';
import { Cradle } from '../container.js';
import { AppError } from '../http/errors.js';
import { detectMimeType } from './fileType.js';

export class DocumentService {
  private documents: Cradle['documentRepository'];
  private storage: Cradle['storage'];
  private queue: Cradle['documentQueue'];

  constructor({ documentRepository, storage, documentQueue }: Cradle) {
    this.documents = documentRepository;
    this.storage = storage;
    this.queue = documentQueue;
  }

  list(userId: string) {
    return this.documents.listForUser(userId);
  }

  async get(userId: string, id: string) {
    const document = await this.documents.findForUser(userId, id);
    // another user's document also gives 404, so nobody learns that it exists
    if (!document) throw new AppError(404, 'Document not found');
    return document;
  }

  async upload(userId: string, file: Express.Multer.File) {
    const documentId = randomUUID();
    const version = await this.saveFile(userId, documentId, 1, file);

    await this.documents.create(userId, documentId, file.originalname, version);
    await this.addToQueue(version.id);

    return this.get(userId, documentId);
  }

  async uploadNewVersion(userId: string, documentId: string, file: Express.Multer.File) {
    const document = await this.get(userId, documentId);
    const nextNumber = document.versions![0]!.version_no + 1; // newest is first
    const version = await this.saveFile(userId, documentId, nextNumber, file);

    try {
      await this.documents.addVersion(documentId, version);
    } catch (error) {
      await this.storage.delete(version.storage_path);
      // two uploads at the same time got the same number
      if (error instanceof UniqueViolationError) {
        throw new AppError(409, 'Another upload is in progress, try again');
      }
      throw error;
    }
    await this.addToQueue(version.id);

    return this.get(userId, documentId);
  }

  async delete(userId: string, documentId: string) {
    await this.get(userId, documentId); // 404 if it is not yours
    await this.documents.delete(userId, documentId);
    await this.storage.delete(`${userId}/${documentId}`);
  }

  // checks the file, writes it to storage and returns the new version's details
  private async saveFile(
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
    await this.storage.save(storagePath, file.buffer);

    return {
      id,
      version_no: versionNumber,
      mime_type: mimeType,
      sha256: createHash('sha256').update(file.buffer).digest('hex'),
      storage_path: storagePath,
    };
  }

  private async addToQueue(versionId: string) {
    try {
      await this.queue.add('process', { versionId }, { jobId: versionId });
    } catch {
      await this.documents.markVersionFailed(versionId, 'Could not queue for processing');
    }
  }
}
