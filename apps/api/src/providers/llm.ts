// Talks to the language model. LLM_PROVIDER in .env picks Groq (online) or
// Ollama (on your machine). Both understand the same request format.
import { env } from '../config/env.js';

export async function askLLM(instructions: string, question: string) {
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
      messages: [
        { role: 'system', content: instructions },
        { role: 'user', content: question },
      ],
    }),
    signal: AbortSignal.timeout(60_000),
  });

  if (!response.ok) throw new Error(`LLM request failed with status ${response.status}`);

  const data = (await response.json()) as { choices: { message: { content: string } }[] };
  return data.choices[0]!.message.content.trim();
}
