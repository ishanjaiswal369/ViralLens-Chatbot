import { Model } from 'objection';
import { Chunk } from './Chunk.js';
import { Message } from './Message.js';

export class MessageSource extends Model {
  static tableName = 'message_sources';
  // this table has no "id" column
  static idColumn = ['message_id', 'number'];

  declare message_id: string;
  declare chunk_id: string;
  declare number: number;

  declare message?: Message;
  declare chunk?: Chunk;

  static relationMappings = () => ({
    message: {
      relation: Model.BelongsToOneRelation,
      modelClass: Message,
      join: { from: 'message_sources.message_id', to: 'messages.id' },
    },
    chunk: {
      relation: Model.BelongsToOneRelation,
      modelClass: Chunk,
      join: { from: 'message_sources.chunk_id', to: 'chunks.id' },
    },
  });
}
