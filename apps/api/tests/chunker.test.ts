import { readFile } from 'node:fs/promises';
import { describe, expect, it } from 'vitest';
import { chunkPages } from '../src/services/chunker.js';
import { extractPages } from '../src/services/parser.js';

const fixture = (name: string) => readFile(new URL(`./fixtures/${name}`, import.meta.url));

describe('extractPages', () => {
  it('reads a PDF page by page and keeps table rows on one line', async () => {
    const pages = await extractPages(await fixture('sample-table.pdf'), 'application/pdf');

    expect(pages.map((p) => p.pageNumber)).toEqual([1, 2]);
    expect(pages[0]!.text).toContain('Pro Rs 1,499 15 days');
    expect(pages[1]!.text).toContain('Metro 3 Rs 40 1 Rs 120');
  });

  it('reads a docx file', async () => {
    const mime = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
    const pages = await extractPages(await fixture('sample.docx'), mime);

    expect(pages[0]!.text).toContain('Refund policy sample');
  });
});

describe('chunkPages', () => {
  const page = (text: string, pageNumber = 1) => ({ pageNumber, text });

  it('never mixes two pages in one chunk', async () => {
    const chunks = await chunkPages([page('first', 1), page('second', 2)]);

    expect(chunks).toEqual([
      { pageNumber: 1, content: 'first' },
      { pageNumber: 2, content: 'second' },
    ]);
  });

  it('keeps lines whole and repeats a little between chunks', async () => {
    const lines = Array.from({ length: 100 }, (_, i) => `Line ${i} ${'word '.repeat(10)}`.trim());
    const chunks = await chunkPages([page(lines.join('\n'))]);

    expect(chunks.length).toBeGreaterThan(1);
    for (const chunk of chunks) {
      expect(chunk.content.length).toBeLessThanOrEqual(1500);
      for (const line of chunk.content.split('\n')) expect(lines).toContain(line);
    }
    const lastLineOfFirst = chunks[0]!.content.split('\n').at(-1)!;
    expect(chunks[1]!.content).toContain(lastLineOfFirst);
  });

  it('cuts a very long line into pieces and gives nothing for empty text', async () => {
    const chunks = await chunkPages([page('word '.repeat(1000))]);

    expect(chunks.length).toBeGreaterThan(1);
    expect(chunks.every((c) => c.content.length <= 1500)).toBe(true);
    expect(await chunkPages([page('  \n ')])).toEqual([]);
  });
});
