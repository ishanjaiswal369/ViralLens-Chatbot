import { Model } from 'objection';
import { DocumentVersion } from './DocumentVersion.js';
import { User } from './User.js';

export class Document extends Model {
  static tableName = 'documents';

  declare id: string;
  declare user_id: string;
  declare title: string;
  declare active_version_id: string | null;
  declare created_at: Date;

  declare user?: User;
  declare versions?: DocumentVersion[];
  declare activeVersion?: DocumentVersion;

  static relationMappings = () => ({
    user: {
      relation: Model.BelongsToOneRelation, // belongsTo
      modelClass: User,
      join: { from: 'documents.user_id', to: 'users.id' },
    },
    versions: {
      relation: Model.HasManyRelation,
      modelClass: DocumentVersion,
      join: { from: 'documents.id', to: 'document_versions.document_id' },
    },
    activeVersion: {
      relation: Model.BelongsToOneRelation,
      modelClass: DocumentVersion,
      join: { from: 'documents.active_version_id', to: 'document_versions.id' },
    },
  });
}
