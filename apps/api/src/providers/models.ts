// The two search models. Both run on our own machine.
import type {
  FeatureExtractionPipeline,
  PreTrainedModel,
  PreTrainedTokenizer,
} from '@huggingface/transformers';
import { env } from '../config/env.js';

// both names are also written in scripts/download-model.mjs
const EMBEDDER = 'Xenova/bge-base-en-v1.5';
const RERANKER = 'Xenova/ms-marco-MiniLM-L-6-v2';

// the library and the models are loaded on first use, because they need a lot of memory
let embedder: FeatureExtractionPipeline | undefined;
let reranker: { tokenizer: PreTrainedTokenizer; model: PreTrainedModel } | undefined;

async function loadLibrary() {
  const library = await import('@huggingface/transformers');
  library.env.cacheDir = env.MODEL_CACHE_DIR;
  return library;
}

// turns each text into a list of 768 numbers ("embedding"); similar texts get similar numbers
export async function embed(texts: string[]) {
  const { pipeline } = await loadLibrary();
  embedder ??= await pipeline('feature-extraction', EMBEDDER, { dtype: 'q8' });

  const vectors: number[][] = [];
  // 16 at a time, so memory stays low
  for (let i = 0; i < texts.length; i += 16) {
    const output = await embedder(texts.slice(i, i + 16), { pooling: 'cls', normalize: true });
    vectors.push(...(output.tolist() as number[][]));
  }
  return vectors;
}

// says how well each text answers the question (0 = not at all, 1 = very well)
export async function rerank(question: string, texts: string[]) {
  const { AutoTokenizer, AutoModelForSequenceClassification } = await loadLibrary();
  reranker ??= {
    tokenizer: await AutoTokenizer.from_pretrained(RERANKER),
    model: await AutoModelForSequenceClassification.from_pretrained(RERANKER, { dtype: 'q8' }),
  };

  const inputs = reranker.tokenizer(new Array(texts.length).fill(question), {
    text_pair: texts,
    padding: true,
    truncation: true,
  });
  const { logits } = await reranker.model(inputs);
  // the "sigmoid" formula turns the model's raw number into 0..1
  return (logits.tolist() as number[][]).map(([score]) => 1 / (1 + Math.exp(-score!)));
}
