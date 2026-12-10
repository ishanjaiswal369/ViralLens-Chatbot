import { Model } from 'objection';
import { Document } from './Document.js';
import { Message } from './Message.js';

export class User extends Model {
  static tableName = 'users';

  // columns ("declare" only tells TypeScript the type)
  declare id: string;
  declare email: string;
  declare password_hash: string;

  // relationships
  declare documents?: Document[];
  declare messages?: Message[];

  static relationMappings = () => ({
    documents: {
      relation: Model.HasManyRelation, // hasMany
      modelClass: Document,
      join: { from: 'users.id', to: 'documents.user_id' },
    },
    messages: {
      relation: Model.HasManyRelation,
      modelClass: Message,
      join: { from: 'users.id', to: 'messages.user_id' },
    },
  });
}
