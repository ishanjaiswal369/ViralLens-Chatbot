// Where uploaded files are kept: a local folder, or an Amazon S3 bucket.
// STORAGE_DRIVER in .env picks one.
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import {
  DeleteObjectsCommand,
  GetObjectCommand,
  paginateListObjectsV2,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { env } from '../config/env.js';

export interface StorageDriver {
  save(filePath: string, data: Buffer): Promise<void>;
  read(filePath: string): Promise<Buffer>;
  delete(filePath: string): Promise<void>; // a file or a whole folder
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

  read(filePath: string) {
    return readFile(this.fullPath(filePath));
  }

  async delete(filePath: string) {
    await rm(this.fullPath(filePath), { recursive: true, force: true });
  }

  private fullPath(filePath: string) {
    return path.resolve(this.folder, filePath);
  }
}

export class S3Storage implements StorageDriver {
  private client: S3Client;
  private bucket: string;

  constructor(bucket: string, region: string, endpoint?: string) {
    this.bucket = bucket;
    // The access keys are read by the AWS SDK itself (AWS_ACCESS_KEY_ID, ...).
    // "endpoint" is only for a local S3 copy; leave it empty for real AWS.
    this.client = new S3Client(endpoint ? { region, endpoint, forcePathStyle: true } : { region });
  }

  async save(filePath: string, data: Buffer) {
    await this.client.send(
      new PutObjectCommand({ Bucket: this.bucket, Key: filePath, Body: data }),
    );
  }

  async read(filePath: string) {
    const result = await this.client.send(
      new GetObjectCommand({ Bucket: this.bucket, Key: filePath }),
    );
    return Buffer.from(await result.Body!.transformToByteArray());
  }

  async delete(filePath: string) {
    // S3 has no real folders: list every file starting with this path, then delete them
    const pages = paginateListObjectsV2(
      { client: this.client },
      { Bucket: this.bucket, Prefix: filePath },
    );

    for await (const page of pages) {
      const objects = (page.Contents ?? []).map((file) => ({ Key: file.Key! }));
      if (objects.length === 0) continue;

      const result = await this.client.send(
        new DeleteObjectsCommand({ Bucket: this.bucket, Delete: { Objects: objects } }),
      );
      if (result.Errors?.length) throw new Error('Could not delete files from S3');
    }
  }
}

function createStorage(): StorageDriver {
  if (env.STORAGE_DRIVER === 's3') {
    return new S3Storage(env.S3_BUCKET!, env.AWS_REGION, env.S3_ENDPOINT);
  }
  return new LocalStorage(env.STORAGE_DIR);
}

export const storage = createStorage();
