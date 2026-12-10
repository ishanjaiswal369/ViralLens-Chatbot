// Turns text into numbers ("embeddings") with a model that runs on our own machine.
import type { FeatureExtractionPipeline } from '@huggingface/transformers';
import { env } from '../config/env.js';

// also written in scripts/download-model.mjs
const MODEL = 'Xenova/bge-base-en-v1.5';
const BATCH_SIZE = 16;

let model: Promise<FeatureExtractionPipeline> | undefined;

// loaded on first use, because it takes a few seconds and a lot of memory
async function loadModel(): Promise<FeatureExtractionPipeline> {
  const transformers = await import('@huggingface/transformers');
  transformers.env.cacheDir = env.MODEL_CACHE_DIR;
  return transformers.pipeline('feature-extraction', MODEL, { dtype: 'q8' });
}

export async function embed(texts: string[]) {
  model ??= loadModel();
  const run = await model.catch((error) => {
    model = undefined; // try loading again next time
    throw error;
  });

  const vectors: number[][] = [];
  for (let i = 0; i < texts.length; i += BATCH_SIZE) {
    const batch = texts.slice(i, i + BATCH_SIZE);
    const output = await run(batch, { pooling: 'cls', normalize: true });
    vectors.push(...(output.tolist() as number[][]));
  }
  return vectors;
}
