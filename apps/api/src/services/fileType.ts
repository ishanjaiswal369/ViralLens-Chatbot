// Finds the real type of a file by looking inside it, not by trusting its name.
import { isUtf8 } from 'node:buffer';
import path from 'node:path';
import { fileTypeFromBuffer } from 'file-type';

const allowedBinaryTypes = [
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document', // .docx
];

// returns the type, or undefined if we do not accept this file
export async function detectMimeType(data: Buffer, fileName: string) {
  const found = await fileTypeFromBuffer(data);
  if (found) return allowedBinaryTypes.includes(found.mime) ? found.mime : undefined;

  // text files have no signature: check the name AND that the content is really text
  const extension = path.extname(fileName).toLowerCase();
  const isText = isUtf8(data) && !data.includes(0);
  if (isText && extension === '.txt') return 'text/plain';
  if (isText && extension === '.md') return 'text/markdown';

  return undefined;
}
