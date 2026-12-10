// Downloads the embedding model while the Docker image is built,
// so the running app does not need to download it.
import console from 'node:console';
import process from 'node:process';
import { env, pipeline } from '@huggingface/transformers';

env.cacheDir = process.env.MODEL_CACHE_DIR ?? '.model-cache';
await pipeline('feature-extraction', 'Xenova/bge-base-en-v1.5', { dtype: 'q8' });
console.log('Model downloaded to', env.cacheDir);
