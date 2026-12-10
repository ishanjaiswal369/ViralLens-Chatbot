// Where uploaded files are kept: a local folder, or an Amazon S3 bucket.
// STORAGE_DRIVER in .env picks one. Both have save, read and delete.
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

const fullPath = (filePath: string) => path.resolve(env.STORAGE_DIR, filePath);

const localFolder = {
  async save(filePath: string, data: Buffer) {
    await mkdir(path.dirname(fullPath(filePath)), { recursive: true });
    await writeFile(fullPath(filePath), data);
  },

  read(filePath: string) {
    return readFile(fullPath(filePath));
  },

  // a file or a whole folder
  async delete(filePath: string) {
    await rm(fullPath(filePath), { recursive: true, force: true });
  },
};

// The access keys are read by the AWS SDK itself (AWS_ACCESS_KEY_ID, ...).
// S3_ENDPOINT is only for a local copy of S3; leave it empty for real AWS.
const s3 = new S3Client({
  region: env.AWS_REGION,
  ...(env.S3_ENDPOINT && { endpoint: env.S3_ENDPOINT, forcePathStyle: true }),
});
const Bucket = env.S3_BUCKET;

const s3Bucket: typeof localFolder = {
  async save(filePath, data) {
    await s3.send(new PutObjectCommand({ Bucket, Key: filePath, Body: data }));
  },

  async read(filePath) {
    const result = await s3.send(new GetObjectCommand({ Bucket, Key: filePath }));
    return Buffer.from(await result.Body!.transformToByteArray());
  },

  async delete(filePath) {
    // S3 has no real folders: list every file starting with this path, then delete them
    const pages = paginateListObjectsV2({ client: s3 }, { Bucket, Prefix: filePath });

    for await (const page of pages) {
      const objects = (page.Contents ?? []).map((file) => ({ Key: file.Key! }));
      if (objects.length === 0) continue;

      const command = new DeleteObjectsCommand({ Bucket, Delete: { Objects: objects } });
      const result = await s3.send(command);
      if (result.Errors?.length) throw new Error('Could not delete files from S3');
    }
  },
};

export const storage = env.STORAGE_DRIVER === 's3' ? s3Bucket : localFolder;
