import { appConfig } from '../../config';
import { LLMProviderType } from '../../types';
import { GeminiEmbeddingProvider, GeminiLLMProvider } from './gemini.provider';
import { OllamaEmbeddingProvider, OllamaLLMProvider } from './ollama.provider';
import type { EmbeddingProvider, LLMProvider } from './types.provider';

const geminiEmbedding = new GeminiEmbeddingProvider();
const geminiLLM = new GeminiLLMProvider();

const ollamaEmbedding = new OllamaEmbeddingProvider();
const ollamaLLM = new OllamaLLMProvider();

export function getEmbeddingProvider(type?: string): EmbeddingProvider {
  const selected = (type || appConfig.defaults.llmProvider).toLowerCase();
  if (selected === 'ollama') {
    return ollamaEmbedding;
  }
  return geminiEmbedding;
}

export function getLLMProvider(type?: string): LLMProvider {
  const selected = (type || appConfig.defaults.llmProvider).toLowerCase();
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
      chatModel: appConfig.providers.gemini.chatModel,
      embedModel: appConfig.providers.gemini.embedModel,
    },
    ollama: {
      embeddings: ollamaEmbedHealth,
      llm: ollamaLLMHealth,
      chatModel: appConfig.providers.ollama.chatModel,
      embedModel: appConfig.providers.ollama.embedModel,
      baseUrl: appConfig.providers.ollama.baseUrl,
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
