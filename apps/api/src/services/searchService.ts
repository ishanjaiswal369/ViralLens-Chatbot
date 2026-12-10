// Finds the pieces of text that can answer a question.
import { embed } from '../providers/embeddings.js';
import { rerank } from '../providers/reranker.js';
import { FoundChunk, searchByKeywords, searchByMeaning } from '../repositories/chunkRepository.js';

const CANDIDATES = 20;
const MAX_SOURCES = 5;
// below this the text does not answer the question, so we say we do not know
const MIN_SCORE = 0.001;
// the embedding model works better when a question starts with this
const QUESTION_PREFIX = 'Represent this sentence for searching relevant passages: ';

export async function search(userId: string, question: string) {
  const [vector] = await embed([QUESTION_PREFIX + question]);
  const results = await Promise.all([
    searchByMeaning(userId, vector!, CANDIDATES),
    searchByKeywords(userId, question, CANDIDATES),
  ]);
  const candidates = mergeByRank(results).slice(0, CANDIDATES);
  if (candidates.length === 0) return [];

  const scores = await rerank(
    question,
    candidates.map((chunk) => chunk.content),
  );
  return candidates
    .map((chunk, i) => ({ ...chunk, score: scores[i]! }))
    .filter((chunk) => chunk.score >= MIN_SCORE)
    .sort((a, b) => b.score - a.score)
    .slice(0, MAX_SOURCES);
}

// "Reciprocal Rank Fusion": a chunk gets points for its place in each list,
// so chunks that both searches like end up on top
export function mergeByRank(lists: FoundChunk[][]) {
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
