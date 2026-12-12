// Talks to the language model. LLM_PROVIDER in .env picks Groq (online) or
// Ollama (on your machine). Both work with the "openai" library.
import OpenAI from 'openai';
import { env } from '../config/env.js';
import { AppError } from '../http/errors.js';

function connect() {
  if (env.LLM_PROVIDER === 'ollama') {
    const client = new OpenAI({ baseURL: `${env.OLLAMA_URL}/v1`, apiKey: 'not-needed' });
    return { client, model: env.OLLAMA_MODEL };
  }

  if (!env.GROQ_API_KEY) throw new AppError(503, 'Chat is not set up: add GROQ_API_KEY to .env');
  const client = new OpenAI({
    baseURL: 'https://api.groq.com/openai/v1',
    apiKey: env.GROQ_API_KEY,
  });
  return { client, model: env.GROQ_MODEL };
}

function messages(instructions: string, question: string) {
  return [
    { role: 'system' as const, content: instructions },
    { role: 'user' as const, content: question },
  ];
}

// the whole answer at once
export async function askLLM(instructions: string, question: string) {
  const { client, model } = connect();
  const response = await client.chat.completions.create(
    { model, temperature: 0, messages: messages(instructions, question) },
    { signal: AbortSignal.timeout(60_000) },
  );
  return response.choices[0]!.message.content!.trim();
}

// the answer in small pieces, while the model is still writing it
export async function* streamLLM(instructions: string, question: string) {
  const { client, model } = connect();
  const signal = AbortSignal.timeout(60_000);
  const stream = await client.chat.completions.create(
    { model, temperature: 0, messages: messages(instructions, question), stream: true },
    { signal },
  );

  for await (const part of stream) {
    const text = part.choices[0]?.delta?.content;
    if (text) yield text;
  }
  // on timeout the library just stops: make that an error, not a half answer
  signal.throwIfAborted();
}
