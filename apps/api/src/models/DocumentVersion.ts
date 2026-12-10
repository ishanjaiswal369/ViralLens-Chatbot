import { Model } from 'objection';
import { Chunk } from './Chunk.js';
import { Document } from './Document.js';

export class DocumentVersion extends Model {
  static tableName = 'document_versions';

  declare id: string;
  declare document_id: string;
  declare version_no: number;
  declare mime_type: string;
  declare sha256: string;
  declare storage_path: string;
  declare status: 'pending' | 'processing' | 'ready' | 'failed';
  declare error: string | null;
  declare summary: string | null;
  declare created_at: Date;

  declare document?: Document;
  declare chunks?: Chunk[];

  static relationMappings = () => ({
    document: {
      relation: Model.BelongsToOneRelation,
      modelClass: Document,
      join: { from: 'document_versions.document_id', to: 'documents.id' },
    },
    chunks: {
      relation: Model.HasManyRelation,
      modelClass: Chunk,
      join: { from: 'document_versions.id', to: 'chunks.version_id' },
    },
  });
}
