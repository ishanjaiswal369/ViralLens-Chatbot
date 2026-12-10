// Finds the pieces of text that can answer a question.
import { Knex } from 'knex';
import { db } from '../database/db.js';
import { embed, rerank } from '../providers/models.js';

const CANDIDATES = 20;
const MAX_SOURCES = 5;
// below this the text does not answer the question, so we say we do not know
const MIN_SCORE = 0.001;
// the embedding model works better when a question starts with this
const QUESTION_PREFIX = 'Represent this sentence for searching relevant passages: ';

export interface FoundChunk {
  chunkId: string;
  content: string;
  page: number | null;
  documentId: string;
  title: string;
  versionNo: number;
}

export async function search(userId: string, question: string) {
  // 1. search twice: by meaning and by words
  const [byMeaning, byWords] = await Promise.all([
    searchByMeaning(userId, question),
    searchByWords(userId, question),
  ]);
  const candidates = mergeByRank([byMeaning, byWords]).slice(0, CANDIDATES);
  if (candidates.length === 0) return [];

  // 2. let the second model score each candidate, and keep the best ones
  const texts = candidates.map((chunk) => chunk.content);
  const scores = await rerank(question, texts);
  return candidates
    .map((chunk, i) => ({ ...chunk, score: scores[i]! }))
    .filter((chunk) => chunk.score >= MIN_SCORE)
    .sort((a, b) => b.score - a.score)
    .slice(0, MAX_SOURCES);
}

// every search starts here: only this user's documents, only their active versions
function userChunks(userId: string, connection: Knex) {
  return connection('chunks')
    .join('documents', 'documents.active_version_id', 'chunks.version_id')
    .join('document_versions', 'document_versions.id', 'chunks.version_id')
    .where('documents.user_id', userId)
    .limit(CANDIDATES)
    .select<FoundChunk[]>(
      'chunks.id as chunkId',
      'chunks.content',
      'chunks.page_number as page',
      'documents.id as documentId',
      'documents.title',
      'document_versions.version_no as versionNo',
    );
}

// closest embeddings first
async function searchByMeaning(userId: string, question: string) {
  const [vector] = await embed([QUESTION_PREFIX + question]);

  return db.transaction(async (trx) => {
    // keep reading the index until enough of THIS user's chunks are found
    await trx.raw('SET LOCAL hnsw.iterative_scan = relaxed_order');
    const rows: FoundChunk[] = await userChunks(userId, trx).orderByRaw('chunks.embedding <=> ?', [
      JSON.stringify(vector),
    ]);
    return rows;
  });
}

// Postgres full-text search
function searchByWords(userId: string, question: string) {
  // a chunk may match any of the words, not necessarily all of them
  const words = db.raw("replace(plainto_tsquery('english', ?)::text, '&', '|')::tsquery", [
    question,
  ]);
  return userChunks(userId, db)
    .whereRaw('chunks.search_text @@ ?', [words])
    .orderByRaw('ts_rank(chunks.search_text, ?) DESC', [words]);
}

// "Reciprocal Rank Fusion": a chunk gets points for its place in each list,
// so chunks that both searches like end up on top
function mergeByRank(lists: FoundChunk[][]) {
  const points = new Map<string, number>();
  const chunks = new Map<string, FoundChunk>();

  for (const list of lists) {
    list.forEach((chunk, place) => {
      points.set(chunk.chunkId, (points.get(chunk.chunkId) ?? 0) + 1 / (60 + place + 1));
      chunks.set(chunk.chunkId, chunk);
    });
  }

  return [...chunks.values()].sort((a, b) => points.get(b.chunkId)! - points.get(a.chunkId)!);
}
