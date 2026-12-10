// Gets the plain text out of a file, page by page.
import mammoth from 'mammoth';
import { extractText, getDocumentProxy } from 'unpdf';

export interface Page {
  pageNumber: number | null; // only PDFs have real pages
  text: string;
}

export async function extractPages(data: Buffer, mimeType: string): Promise<Page[]> {
  if (mimeType === 'application/pdf') {
    const pdf = await getDocumentProxy(new Uint8Array(data));
    const { text } = await extractText(pdf, { mergePages: false });
    return text.map((page, index) => ({ pageNumber: index + 1, text: clean(page) }));
  }

  if (mimeType.includes('wordprocessingml')) {
    return [{ pageNumber: null, text: clean(await docxToText(data)) }];
  }

  return [{ pageNumber: null, text: clean(data.toString('utf8')) }];
}

// Postgres cannot store the "null" character that some files contain
function clean(text: string) {
  return text.replaceAll('\u0000', '');
}

// keeps Word tables readable: one row per line, cells separated by "|"
async function docxToText(data: Buffer) {
  const { value: html } = await mammoth.convertToHtml({ buffer: data });

  const withRows = html.replace(/<tr>(.*?)<\/tr>/gs, (_, row: string) => {
    const cells = row
      .split(/<\/t[dh]>/)
      .slice(0, -1)
      .map((cell) => removeTags(cell.replaceAll('</p>', ' ')).trim());
    return `| ${cells.join(' | ')} |\n`;
  });

  return removeTags(withRows.replace(/<\/(p|h[1-6]|li|table)>/g, '\n'))
    .replaceAll('&lt;', '<')
    .replaceAll('&gt;', '>')
    .replaceAll('&quot;', '"')
    .replaceAll('&#39;', "'")
    .replaceAll('&amp;', '&');
}

function removeTags(html: string) {
  return html.replace(/<[^>]*>/g, '');
}
