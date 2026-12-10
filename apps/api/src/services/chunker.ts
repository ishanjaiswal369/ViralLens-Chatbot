// Cuts text into small pieces ("chunks") for search.
import { RecursiveCharacterTextSplitter } from '@langchain/textsplitters';
import { Page } from './parser.js';

// "recursive": it first tries to cut between paragraphs, then between lines,
// then between words, until every piece is small enough
const splitter = new RecursiveCharacterTextSplitter({
  chunkSize: 1500, // characters, small enough for the embedding model
  chunkOverlap: 200, // repeat a little, so nothing is lost between two chunks
});

// one page at a time, so every chunk knows its page number
export async function chunkPages(pages: Page[]) {
  const chunks: { pageNumber: number | null; content: string }[] = [];
  for (const { pageNumber, text } of pages) {
    for (const content of await splitter.splitText(text)) {
      chunks.push({ pageNumber, content });
    }
  }
  return chunks;
}
