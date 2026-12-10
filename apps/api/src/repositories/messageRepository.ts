// Database queries for the chat history. One history per user.
import { db } from '../database/db.js';
import { Message } from '../models/Message.js';
import { MessageSource } from '../models/MessageSource.js';
import { FoundChunk } from './chunkRepository.js';

export type Source = FoundChunk & { number: number };

export async function addQuestion(userId: string, content: string) {
  await Message.query().insert({ user_id: userId, role: 'user', content });
}

// saves the answer and its sources together, or nothing at all
export function addAnswer(userId: string, content: string, sources: Source[]) {
  return Message.transaction(async (trx) => {
    const message = await Message.query(trx).insert({
      user_id: userId,
      role: 'assistant',
      content,
    });
    if (sources.length > 0) {
      await MessageSource.query(trx).insert(
        sources.map((s) => ({ message_id: message.id, chunk_id: s.chunkId, number: s.number })),
      );
    }
    return message.id;
  });
}

export function listForUser(userId: string) {
  return Message.query().where('user_id', userId).orderBy('created_at');
}

export function listSourcesForUser(userId: string) {
  return db('message_sources')
    .join('messages', 'messages.id', 'message_sources.message_id')
    .join('chunks', 'chunks.id', 'message_sources.chunk_id')
    .join('document_versions', 'document_versions.id', 'chunks.version_id')
    .join('documents', 'documents.id', 'document_versions.document_id')
    .where('messages.user_id', userId)
    .orderBy('message_sources.number')
    .select<(Source & { messageId: string })[]>(
      'message_sources.message_id as messageId',
      'message_sources.number',
      'chunks.id as chunkId',
      'chunks.content',
      'chunks.page_number as page',
      'documents.id as documentId',
      'documents.title',
      'document_versions.version_no as versionNo',
    );
}
