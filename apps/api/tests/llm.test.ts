import { afterEach, expect, it, vi } from 'vitest';
import { streamLLM } from '../src/providers/llm.js';

vi.hoisted(() => {
  process.env.LLM_PROVIDER = 'groq';
  process.env.GROQ_API_KEY = 'test-key';
});

afterEach(() => {
  vi.unstubAllGlobals();
});

it('reads the pieces of a streamed answer, even when a line arrives in two parts', async () => {
  const line = (text: string) => `data: {"choices":[{"delta":{"content":"${text}"}}]}\n\n`;
  const whole = `${line('Hello ')}${line('world')}data: [DONE]\n\n`;
  const parts = [whole.slice(0, 20), whole.slice(20, 70), whole.slice(70)];
  const body = new ReadableStream({
    start(controller) {
      for (const part of parts) controller.enqueue(new TextEncoder().encode(part));
      controller.close();
    },
  });
  vi.stubGlobal('fetch', async () => new Response(body));

  const pieces: string[] = [];
  for await (const text of streamLLM('instructions', 'question')) pieces.push(text);

  expect(pieces).toEqual(['Hello ', 'world']);
});
