// Where uploaded files are kept. To use S3 later, write another class
// with the same three functions.
import { mkdir, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';

export interface StorageDriver {
  save(filePath: string, data: Buffer): Promise<void>;
  delete(filePath: string): Promise<void>; // a file or a whole folder
  fullPath(filePath: string): string;
}

export class LocalStorage implements StorageDriver {
  private folder: string;

  constructor(folder: string) {
    this.folder = folder;
  }

  async save(filePath: string, data: Buffer) {
    const target = this.fullPath(filePath);
    await mkdir(path.dirname(target), { recursive: true });
    await writeFile(target, data);
  }

  async delete(filePath: string) {
    await rm(this.fullPath(filePath), { recursive: true, force: true });
  }

  fullPath(filePath: string) {
    return path.resolve(this.folder, filePath);
  }
}
