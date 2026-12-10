import multer from 'multer';

// Reads one file from the form field "file" and keeps it in memory.
export function uploadFile(maxMegabytes: number) {
  return multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: maxMegabytes * 1024 * 1024, files: 1, fields: 0 },
    defParamCharset: 'utf8', // keeps non-English file names readable
  }).single('file');
}
