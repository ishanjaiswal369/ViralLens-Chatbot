// Cuts text into small pieces ("chunks") for search.
// Rules: a chunk stays on one page, a line (so a table row) is never cut in the
// middle, and a "|" table that gets split repeats its heading row.
import { Page } from './parser.js';

const MAX_LENGTH = 1500; // characters, small enough for the embedding model
const OVERLAP = 200; // repeat a little, so a sentence is not lost between two chunks

export function chunkPages(pages: Page[]) {
  return pages.flatMap((page) =>
    chunkText(page.text).map((content) => ({ pageNumber: page.pageNumber, content })),
  );
}

function chunkText(text: string) {
  const lines = text
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .flatMap(splitLongLine);

  const chunks: string[] = [];
  let current: string[] = [];
  let heading: string[] = []; // heading rows of the table we are inside

  for (const line of lines) {
    const isRow = line.startsWith('|');
    const startsTable = isRow && heading.length === 0;
    const isDivider = /^\|[\s:|-]+\|$/.test(line); // markdown "|---|---|"

    if (current.length > 0 && length(current) + line.length > MAX_LENGTH) {
      chunks.push(current.join('\n'));
      current = isRow && !startsTable ? [...heading] : lastLines(current);
    }
    current.push(line);

    if (!isRow) heading = [];
    else if (startsTable || isDivider) heading.push(line);
  }

  if (current.length > 0) chunks.push(current.join('\n'));
  return chunks;
}

function length(lines: string[]) {
  return lines.join('\n').length;
}

// the last few lines of a chunk, to start the next one with
function lastLines(lines: string[]) {
  let start = lines.length;
  while (start > 0 && length(lines.slice(start - 1)) <= OVERLAP) start--;
  return lines.slice(start);
}

// a very long paragraph is cut between words
function splitLongLine(line: string) {
  if (line.length <= MAX_LENGTH) return [line];
  return line.match(new RegExp(`.{1,${MAX_LENGTH}}(\\s|$)|.{1,${MAX_LENGTH}}`, 'g'))!;
}
