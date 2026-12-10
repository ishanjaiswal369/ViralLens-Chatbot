// Talks to the language model. LLM_PROVIDER in .env picks Groq (online) or
// Ollama (on your machine). Both understand the same request format.
import { env } from '../config/env.js';

async function request(instructions: string, question: string, stream: boolean) {
  const useOllama = env.LLM_PROVIDER === 'ollama';
  if (!useOllama && !env.GROQ_API_KEY) throw new Error('GROQ_API_KEY is not set');

  const url = useOllama ? `${env.OLLAMA_URL}/v1` : 'https://api.groq.com/openai/v1';
  const response = await fetch(`${url}/chat/completions`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      ...(useOllama ? {} : { authorization: `Bearer ${env.GROQ_API_KEY}` }),
    },
    body: JSON.stringify({
      model: useOllama ? env.OLLAMA_MODEL : env.GROQ_MODEL,
      temperature: 0,
      stream,
      messages: [
        { role: 'system', content: instructions },
        { role: 'user', content: question },
      ],
    }),
    signal: AbortSignal.timeout(60_000),
  });

  if (!response.ok) throw new Error(`LLM request failed with status ${response.status}`);
  return response;
}

// the whole answer at once
export async function askLLM(instructions: string, question: string) {
  const response = await request(instructions, question, false);
  const data = (await response.json()) as { choices: { message: { content: string } }[] };
  return data.choices[0]!.message.content.trim();
}

// the answer in small pieces, while the model is still writing it
export async function* streamLLM(instructions: string, question: string) {
  const response = await request(instructions, question, true);
  const decoder = new TextDecoder();
  let unfinished = '';

  for await (const bytes of response.body!) {
    const lines = (unfinished + decoder.decode(bytes, { stream: true })).split('\n');
    unfinished = lines.pop()!; // the last line may not be complete yet

    for (const line of lines) {
      if (!line.startsWith('data: ')) continue;
      const data = line.slice('data: '.length).trim();
      if (data === '[DONE]') continue;

      const json = JSON.parse(data);
      if (json.error) throw new Error('The language model stopped with an error');
      const text: string | undefined = json.choices?.[0]?.delta?.content;
      if (text) yield text;
    }
  }
}
