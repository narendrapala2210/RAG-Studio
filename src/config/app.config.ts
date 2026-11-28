import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config();

const envSchema = z.object({
  PORT: z.coerce.number().default(3000),
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  CORS_ALLOWED_ORIGINS: z.string().default('*'),

  // Defaults
  DEFAULT_LLM_PROVIDER: z.enum(['gemini', 'ollama', 'openai']).default('ollama'),
  DEFAULT_VECTOR_STORE: z.enum(['qdrant', 'local']).default('qdrant'),

  // MongoDB Configuration
  MONGODB_URI: z.string().default('mongodb://127.0.0.1:27017/rag_db'),

  // Google Gemini
  GEMINI_API_KEY: z.string().optional().default(''),
  GEMINI_CHAT_MODEL: z.string().default('gemini-1.5-flash'),
  GEMINI_EMBED_MODEL: z.string().default('text-embedding-004'),

  // OpenAI
  OPENAI_API_KEY: z.string().optional().default(''),
  OPENAI_BASE_URL: z.string().default('https://api.openai.com/v1'),
  OPENAI_CHAT_MODEL: z.string().default('gpt-4o-mini'),
  OPENAI_EMBED_MODEL: z.string().default('text-embedding-3-small'),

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

const raw = parsed.data;

/**
 * Structured, nested application configuration object
 */
export const appConfig = {
  server: {
    port: raw.PORT,
    nodeEnv: raw.NODE_ENV,
    isProduction: raw.NODE_ENV === 'production',
    isDevelopment: raw.NODE_ENV === 'development',
    isTest: raw.NODE_ENV === 'test',
    allowedOrigins:
      raw.CORS_ALLOWED_ORIGINS === '*'
        ? '*'
        : raw.CORS_ALLOWED_ORIGINS.split(',').map((o) => o.trim()),
  },

  defaults: {
    llmProvider: raw.DEFAULT_LLM_PROVIDER,
    vectorStore: raw.DEFAULT_VECTOR_STORE,
  },

  mongodb: {
    uri: raw.MONGODB_URI,
  },

  providers: {
    gemini: {
      apiKey: raw.GEMINI_API_KEY,
      chatModel: raw.GEMINI_CHAT_MODEL,
      embedModel: raw.GEMINI_EMBED_MODEL,
    },
    ollama: {
      baseUrl: raw.OLLAMA_BASE_URL,
      chatModel: raw.OLLAMA_CHAT_MODEL,
      embedModel: raw.OLLAMA_EMBED_MODEL,
    },
    openai: {
      apiKey: raw.OPENAI_API_KEY,
      baseUrl: raw.OPENAI_BASE_URL,
      chatModel: raw.OPENAI_CHAT_MODEL,
      embedModel: raw.OPENAI_EMBED_MODEL,
      supportedChatModels: ['gpt-4o-mini', 'gpt-4o', 'o1-mini'],
      supportedEmbedModels: ['text-embedding-3-small', 'text-embedding-3-large'],
    },
  },

  vectorStore: {
    qdrant: {
      url: raw.QDRANT_URL,
      apiKey: raw.QDRANT_API_KEY,
      collection: raw.QDRANT_COLLECTION,
    },
  },

  redis: {
    host: raw.REDIS_HOST,
    port: raw.REDIS_PORT,
    password: raw.REDIS_PASSWORD || undefined,
  },

  queues: {
    ingestionConcurrency: raw.QUEUE_INGESTION_CONCURRENCY,
    chatConcurrency: raw.QUEUE_CHAT_CONCURRENCY,
  },

  ingestion: {
    chunkSize: raw.CHUNK_SIZE,
    chunkOverlap: raw.CHUNK_OVERLAP,
  },

  auth: {
    jwtSecret: raw.JWT_SECRET,
    jwtExpiresInSeconds: raw.JWT_EXPIRES_IN_SECONDS,
    requireAuth: raw.REQUIRE_AUTH,
  },
} as const;

export type AppConfig = typeof appConfig;

// Export aliases
export const config = appConfig;
export const env = raw;

export default appConfig;
