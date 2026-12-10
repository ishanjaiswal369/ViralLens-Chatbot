import { Request, Response } from 'express';
import { z } from 'zod';
import * as documentService from '../../services/documentService.js';
import { AppError } from '../errors.js';

export async function index(req: Request, res: Response) {
  const documents = await documentService.list(req.userId!);
  res.json({ documents });
}

export async function show(req: Request, res: Response) {
  const document = await documentService.get(req.userId!, documentId(req));
  res.json({ document });
}

export async function store(req: Request, res: Response) {
  const document = await documentService.upload(req.userId!, uploadedFile(req));
  res.status(201).json({ document });
}

export async function storeVersion(req: Request, res: Response) {
  const document = await documentService.uploadNewVersion(
    req.userId!,
    documentId(req),
    uploadedFile(req),
  );
  res.status(201).json({ document });
}

export async function destroy(req: Request, res: Response) {
  await documentService.remove(req.userId!, documentId(req));
  res.status(204).end();
}

function documentId(req: Request) {
  const id = z.uuid().safeParse(req.params.id);
  if (!id.success) throw new AppError(404, 'Document not found');
  return id.data;
}

function uploadedFile(req: Request) {
  if (!req.file?.size) throw new AppError(400, 'Send a non-empty file in the "file" field');
  return req.file;
}
