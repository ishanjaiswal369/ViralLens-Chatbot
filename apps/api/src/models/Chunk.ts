import { Model } from 'objection';
import { DocumentVersion } from './DocumentVersion.js';

export class Chunk extends Model {
  static tableName = 'chunks';

  declare id: string;
  declare version_id: string;
  declare page_number: number | null;
  declare content: string;
  declare embedding: string; // looks like "[0.1,0.2,...]"

  declare version?: DocumentVersion;

  static relationMappings = () => ({
    version: {
      relation: Model.BelongsToOneRelation,
      modelClass: DocumentVersion,
      join: { from: 'chunks.version_id', to: 'document_versions.id' },
    },
  });
}
