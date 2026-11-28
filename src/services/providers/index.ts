import { appConfig } from '../../config';
import { LLMProviderType } from '../../types';
import { GeminiEmbeddingProvider, GeminiLLMProvider } from './gemini.provider';
import { OllamaEmbeddingProvider, OllamaLLMProvider } from './ollama.provider';
import { OpenAIEmbeddingProvider, OpenAILLMProvider } from './openai.provider';
import type { EmbeddingProvider, LLMProvider } from './types.provider';

const geminiEmbedding = new GeminiEmbeddingProvider();
const geminiLLM = new GeminiLLMProvider();

const ollamaEmbedding = new OllamaEmbeddingProvider();
const ollamaLLM = new OllamaLLMProvider();

const openaiEmbedding = new OpenAIEmbeddingProvider();
const openaiLLM = new OpenAILLMProvider();

export function getEmbeddingProvider(type?: string): EmbeddingProvider {
  const raw = (type || appConfig.defaults.llmProvider).toLowerCase();
  if (raw.startsWith('openai')) {
    const parts = raw.split(':');
    const modelOverride = parts[1];
    if (modelOverride) {
      return new OpenAIEmbeddingProvider(modelOverride);
    }
    return openaiEmbedding;
  }
  if (raw === 'ollama') {
    return ollamaEmbedding;
  }
  return geminiEmbedding;
}

export function getLLMProvider(type?: string): LLMProvider {
  const raw = (type || appConfig.defaults.llmProvider).toLowerCase();
  if (raw.startsWith('openai')) {
    const parts = raw.split(':');
    const modelOverride = parts[1];
    if (modelOverride) {
      return new OpenAILLMProvider(modelOverride);
    }
    return openaiLLM;
  }
  if (raw === 'ollama') {
    return ollamaLLM;
  }
  return geminiLLM;
}

export async function getProviderStatuses() {
  const [
    geminiEmbedHealth,
    geminiLLMHealth,
    ollamaEmbedHealth,
    ollamaLLMHealth,
    openaiEmbedHealth,
    openaiLLMHealth,
  ] = await Promise.all([
    geminiEmbedding.checkHealth(),
    geminiLLM.checkHealth(),
    ollamaEmbedding.checkHealth(),
    ollamaLLM.checkHealth(),
    openaiEmbedding.checkHealth(),
    openaiLLM.checkHealth(),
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
    openai: {
      embeddings: openaiEmbedHealth,
      llm: openaiLLMHealth,
      chatModel: appConfig.providers.openai.chatModel,
      embedModel: appConfig.providers.openai.embedModel,
      supportedChatModels: appConfig.providers.openai.supportedChatModels,
      supportedEmbedModels: appConfig.providers.openai.supportedEmbedModels,
    },
  };
}

export type { EmbeddingProvider, LLMProvider };
export {
  GeminiEmbeddingProvider,
  GeminiLLMProvider,
  OllamaEmbeddingProvider,
  OllamaLLMProvider,
  OpenAIEmbeddingProvider,
  OpenAILLMProvider,
};
