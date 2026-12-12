import { randomBytes } from 'node:crypto';
import console from 'node:console';
import { z } from 'zod';

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(3001),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace']).default('info'),
  DATABASE_URL: z.url(),
  REDIS_URL: z.url(),
  // if it is empty, a random one is made at every start (not allowed in production)
  JWT_SECRET: z
    .string()
    .min(32)
    // the example value is public: anyone could create logins with it
    .refine((value) => !value.startsWith('change-me'), 'write your own random JWT_SECRET')
    .optional(),
  STORAGE_DIR: z.string().default('storage'),
  MAX_UPLOAD_MB: z.coerce.number().positive().default(10),
  STORAGE_DRIVER: z.enum(['local', 's3']).default('local'),
  S3_BUCKET: z.string().optional(),
  S3_ENDPOINT: z.string().optional(),
  AWS_REGION: z.string().default('ap-south-1'),
  LLM_PROVIDER: z.enum(['groq', 'ollama']).default('groq'),
  GROQ_API_KEY: z.string().optional(),
  GROQ_MODEL: z.string().default('openai/gpt-oss-120b'),
  OLLAMA_URL: z.url().default('http://localhost:11434'),
  OLLAMA_MODEL: z.string().default('llama3.1:8b'),
  MODEL_CACHE_DIR: z.string().default('.model-cache'),
});

export type Env = Omit<z.infer<typeof envSchema>, 'JWT_SECRET'> & { JWT_SECRET: string };

export function loadEnv(source: NodeJS.ProcessEnv = process.env): Env {
  const result = envSchema
    .refine((env) => env.STORAGE_DRIVER !== 's3' || env.S3_BUCKET, {
      message: 'S3_BUCKET is required when STORAGE_DRIVER=s3',
    })
    .refine((env) => env.JWT_SECRET || env.NODE_ENV !== 'production', {
      message: 'JWT_SECRET is required in production',
    })
    .safeParse(source);
  if (!result.success) {
    throw new Error(`Invalid environment:\n${z.prettifyError(result.error)}`);
  }
  if (result.data.JWT_SECRET) return { ...result.data, JWT_SECRET: result.data.JWT_SECRET };

  console.warn('JWT_SECRET is empty: using a random one, everyone is logged out on restart');
  return { ...result.data, JWT_SECRET: randomBytes(32).toString('hex') };
}

// read once when the app starts; import this wherever a setting is needed
export const env = loadEnv();
