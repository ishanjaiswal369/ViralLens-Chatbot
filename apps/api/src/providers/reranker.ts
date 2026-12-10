// A second, more careful model: reads the question together with each text
// and says how well the text answers it (0 = not at all, 1 = very well).
import type { PreTrainedModel, PreTrainedTokenizer } from '@huggingface/transformers';
import { env } from '../config/env.js';

// also written in scripts/download-model.mjs
const MODEL = 'Xenova/ms-marco-MiniLM-L-6-v2';

let loaded: Promise<[PreTrainedTokenizer, PreTrainedModel]> | undefined;

async function loadModel(): Promise<[PreTrainedTokenizer, PreTrainedModel]> {
  const transformers = await import('@huggingface/transformers');
  transformers.env.cacheDir = env.MODEL_CACHE_DIR;
  return Promise.all([
    transformers.AutoTokenizer.from_pretrained(MODEL),
    transformers.AutoModelForSequenceClassification.from_pretrained(MODEL, { dtype: 'q8' }),
  ]);
}

export async function rerank(question: string, texts: string[]) {
  loaded ??= loadModel();
  const [tokenizer, model] = await loaded.catch((error) => {
    loaded = undefined; // try loading again next time
    throw error;
  });

  const inputs = tokenizer(new Array(texts.length).fill(question), {
    text_pair: texts,
    padding: true,
    truncation: true,
  });
  const { logits } = await model(inputs);
  // the "sigmoid" formula turns the model's raw number into 0..1
  return (logits.tolist() as number[][]).map(([score]) => 1 / (1 + Math.exp(-score!)));
}
