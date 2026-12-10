// Downloads both models while the Docker image is built,
// so the running app does not need to download them.
import console from 'node:console';
import process from 'node:process';
import {
  AutoModelForSequenceClassification,
  AutoTokenizer,
  env,
  pipeline,
} from '@huggingface/transformers';

env.cacheDir = process.env.MODEL_CACHE_DIR ?? '.model-cache';

// embeddings
await pipeline('feature-extraction', 'Xenova/bge-base-en-v1.5', { dtype: 'q8' });

// reranker
const reranker = 'Xenova/ms-marco-MiniLM-L-6-v2';
await AutoTokenizer.from_pretrained(reranker);
await AutoModelForSequenceClassification.from_pretrained(reranker, { dtype: 'q8' });

console.log('Models downloaded to', env.cacheDir);
