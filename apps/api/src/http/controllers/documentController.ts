import { Request, Response } from 'express';
import { z } from 'zod';
import { Cradle } from '../../container.js';
import { AppError } from '../errors.js';

export class DocumentController {
  private documentService: Cradle['documentService'];

  constructor({ documentService }: Cradle) {
    this.documentService = documentService;
  }

  async index(req: Request, res: Response) {
    const documents = await this.documentService.list(req.userId!);
    res.json({ documents });
  }

  async show(req: Request, res: Response) {
    const document = await this.documentService.get(req.userId!, this.documentId(req));
    res.json({ document });
  }

  async store(req: Request, res: Response) {
    const document = await this.documentService.upload(req.userId!, this.file(req));
    res.status(201).json({ document });
  }

  async storeVersion(req: Request, res: Response) {
    const document = await this.documentService.uploadNewVersion(
      req.userId!,
      this.documentId(req),
      this.file(req),
    );
    res.status(201).json({ document });
  }

  async destroy(req: Request, res: Response) {
    await this.documentService.delete(req.userId!, this.documentId(req));
    res.status(204).end();
  }

  private documentId(req: Request) {
    const id = z.uuid().safeParse(req.params.id);
    if (!id.success) throw new AppError(404, 'Document not found');
    return id.data;
  }

  private file(req: Request) {
    if (!req.file?.size) throw new AppError(400, 'Send a non-empty file in the "file" field');
    return req.file;
  }
}
