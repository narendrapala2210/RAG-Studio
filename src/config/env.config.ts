import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config();

const envSchema = z.object({
  PORT: z.coerce.number().default(3000),
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  
  // Defaults
  DEFAULT_LLM_PROVIDER: z.enum(['gemini', 'ollama']).default('ollama'),
  DEFAULT_VECTOR_STORE: z.enum(['local', 'qdrant']).default('local'),

  // Google Gemini
  GEMINI_API_KEY: z.string().optional().default(''),
  GEMINI_CHAT_MODEL: z.string().default('gemini-1.5-flash'),
  GEMINI_EMBED_MODEL: z.string().default('text-embedding-004'),

  // Ollama
  OLLAMA_BASE_URL: z.string().default('http://127.0.0.1:11434'),
  OLLAMA_CHAT_MODEL: z.string().default('llama3.2'),
  OLLAMA_EMBED_MODEL: z.string().default('nomic-embed-text'),

  // Qdrant
  QDRANT_URL: z.string().default('http://127.0.0.1:6333'),
  QDRANT_API_KEY: z.string().optional().default(''),
  QDRANT_COLLECTION: z.string().default('rag_documents'),

  // Redis & Queue Configuration
  REDIS_HOST: z.string().default('127.0.0.1'),
  REDIS_PORT: z.coerce.number().default(6379),
  REDIS_PASSWORD: z.string().optional().default(''),
  QUEUE_INGESTION_CONCURRENCY: z.coerce.number().default(2),
  QUEUE_CHAT_CONCURRENCY: z.coerce.number().default(2),

  // Ingestion settings
  CHUNK_SIZE: z.coerce.number().default(800),
  CHUNK_OVERLAP: z.coerce.number().default(150),

  // Authentication Configuration
  JWT_SECRET: z.string().default('rag-studio-secret-jwt-key-2026-prod-secure'),
  JWT_EXPIRES_IN_SECONDS: z.coerce.number().default(604800), // 7 days
  REQUIRE_AUTH: z.preprocess((val) => val === 'true' || val === true, z.boolean()).default(false),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error('Invalid environment variables:', parsed.error.format());
  process.exit(1);
}

export const env = parsed.data;
