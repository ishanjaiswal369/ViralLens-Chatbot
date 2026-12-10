// Search queries. Every search is limited to one user and to active versions.
import { Knex } from 'knex';
import { db } from '../database/db.js';

export interface FoundChunk {
  chunkId: string;
  content: string;
  page: number | null;
  documentId: string;
  title: string;
  versionNo: number;
}

function userChunks(userId: string, query: Knex = db) {
  return (
    query('chunks')
      // joining on active_version_id leaves out old and unfinished versions
      .join('documents', 'documents.active_version_id', 'chunks.version_id')
      .join('document_versions', 'document_versions.id', 'chunks.version_id')
      .where('documents.user_id', userId)
      .select<FoundChunk[]>(
        'chunks.id as chunkId',
        'chunks.content',
        'chunks.page_number as page',
        'documents.id as documentId',
        'documents.title',
        'document_versions.version_no as versionNo',
      )
  );
}

// closest embeddings first
export function searchByMeaning(userId: string, vector: number[], limit: number) {
  return db.transaction(async (trx) => {
    // keep reading the index until enough of THIS user's chunks are found
    await trx.raw('SET LOCAL hnsw.iterative_scan = relaxed_order');
    return userChunks(userId, trx)
      .orderByRaw('chunks.embedding <=> ?', [JSON.stringify(vector)])
      .limit(limit);
  });
}

export function searchByKeywords(userId: string, question: string, limit: number) {
  // a chunk may match any of the words, not necessarily all of them
  const words = db.raw("replace(plainto_tsquery('english', ?)::text, '&', '|')::tsquery", [
    question,
  ]);
  return userChunks(userId)
    .whereRaw('chunks.search_text @@ ?', [words])
    .orderByRaw('ts_rank(chunks.search_text, ?) DESC', [words])
    .limit(limit);
}
