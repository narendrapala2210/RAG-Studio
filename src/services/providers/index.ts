import { env } from '../../config/index.js';
import { LLMProviderType } from '../../types/index.js';
import { GeminiEmbeddingProvider, GeminiLLMProvider } from './gemini.provider.js';
import { OllamaEmbeddingProvider, OllamaLLMProvider } from './ollama.provider.js';
import type { EmbeddingProvider, LLMProvider } from './types.provider.js';

const geminiEmbedding = new GeminiEmbeddingProvider();
const geminiLLM = new GeminiLLMProvider();

const ollamaEmbedding = new OllamaEmbeddingProvider();
const ollamaLLM = new OllamaLLMProvider();

export function getEmbeddingProvider(type?: string): EmbeddingProvider {
  const selected = (type || env.DEFAULT_LLM_PROVIDER).toLowerCase();
  if (selected === 'ollama') {
    return ollamaEmbedding;
  }
  return geminiEmbedding;
}

export function getLLMProvider(type?: string): LLMProvider {
  const selected = (type || env.DEFAULT_LLM_PROVIDER).toLowerCase();
  if (selected === 'ollama') {
    return ollamaLLM;
  }
  return geminiLLM;
}

export async function getProviderStatuses() {
  const [geminiEmbedHealth, geminiLLMHealth, ollamaEmbedHealth, ollamaLLMHealth] =
    await Promise.all([
      geminiEmbedding.checkHealth(),
      geminiLLM.checkHealth(),
      ollamaEmbedding.checkHealth(),
      ollamaLLM.checkHealth(),
    ]);

  return {
    gemini: {
      embeddings: geminiEmbedHealth,
      llm: geminiLLMHealth,
      chatModel: env.GEMINI_CHAT_MODEL,
      embedModel: env.GEMINI_EMBED_MODEL,
    },
    ollama: {
      embeddings: ollamaEmbedHealth,
      llm: ollamaLLMHealth,
      chatModel: env.OLLAMA_CHAT_MODEL,
      embedModel: env.OLLAMA_EMBED_MODEL,
      baseUrl: env.OLLAMA_BASE_URL,
    },
  };
}

export type { EmbeddingProvider, LLMProvider };
export {
  GeminiEmbeddingProvider,
  GeminiLLMProvider,
  OllamaEmbeddingProvider,
  OllamaLLMProvider,
};
