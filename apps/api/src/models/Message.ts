import { Model } from 'objection';
import { MessageSource } from './MessageSource.js';
import { User } from './User.js';

export class Message extends Model {
  static tableName = 'messages';

  declare id: string;
  declare user_id: string;
  declare role: 'user' | 'assistant';
  declare content: string;
  declare created_at: Date;

  declare user?: User;
  declare sources?: MessageSource[];

  static relationMappings = () => ({
    user: {
      relation: Model.BelongsToOneRelation,
      modelClass: User,
      join: { from: 'messages.user_id', to: 'users.id' },
    },
    sources: {
      relation: Model.HasManyRelation,
      modelClass: MessageSource,
      join: { from: 'messages.id', to: 'message_sources.message_id' },
    },
  });
}
