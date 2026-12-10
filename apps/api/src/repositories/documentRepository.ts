// All database queries about documents live here.
// Functions that a user can trigger always filter by userId.
import { Document } from '../models/Document.js';
import { DocumentVersion } from '../models/DocumentVersion.js';

type NewVersion = Pick<
  DocumentVersion,
  'id' | 'version_no' | 'mime_type' | 'sha256' | 'storage_path'
>;

export class DocumentRepository {
  listForUser(userId: string) {
    return this.withVersions(userId).orderBy('created_at', 'desc');
  }

  findForUser(userId: string, id: string) {
    return this.withVersions(userId).findById(id);
  }

  // saves the document and its first version together, or nothing at all
  async create(userId: string, id: string, title: string, version: NewVersion) {
    await Document.transaction(async (trx) => {
      await Document.query(trx).insert({ id, user_id: userId, title });
      await DocumentVersion.query(trx).insert({ ...version, document_id: id });
    });
  }

  async addVersion(documentId: string, version: NewVersion) {
    await DocumentVersion.query().insert({ ...version, document_id: documentId });
  }

  // the database also deletes versions, chunks and message sources
  async delete(userId: string, id: string) {
    await Document.query().delete().where({ id, user_id: userId });
  }

  async markVersionFailed(versionId: string, error: string) {
    await DocumentVersion.query().findById(versionId).patch({ status: 'failed', error });
  }

  private withVersions(userId: string) {
    return Document.query()
      .where('user_id', userId)
      .withGraphFetched('versions')
      .modifyGraph('versions', (query) => {
        query.orderBy('version_no', 'desc');
      });
  }
}
