import { Request, Response } from 'express';
import { z } from 'zod';
import { AppError } from '../errors.js';
import * as chatService from '../../services/chatService.js';

const chatRequest = z.object({ question: z.string().trim().min(1).max(1000) });

// Streams the answer with "Server-Sent Events":
// many "token" events, then one "done" event with the final answer and sources.
export async function store(req: Request, res: Response) {
  const { question } = chatRequest.parse(req.body);

  res.set({ 'content-type': 'text/event-stream', 'cache-control': 'no-cache' });
  res.flushHeaders();
  const send = (event: string, data: unknown) =>
    res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);

  try {
    const answer = await chatService.ask(req.userId!, question, (text) => send('token', { text }));
    send('done', answer);
  } catch (error) {
    // the response has already started, so the error is sent as an event
    req.log.error({ err: error }, 'Chat failed');
    const message =
      error instanceof AppError ? error.message : 'Could not answer, please try again';
    send('error', { error: message });
  }
  res.end();
}

export async function index(req: Request, res: Response) {
  const messages = await chatService.history(req.userId!);
  res.json({ messages });
}
