import { describe, expect, it, vi } from 'vitest';
import {
  OpenAIEmbeddingProvider,
  OpenAILLMProvider,
  getEmbeddingProvider,
  getLLMProvider,
  getProviderStatuses,
} from '../../src/services/providers';

describe('Unit: OpenAI Provider Adapter & Factory', () => {
  it('should initialize OpenAIEmbeddingProvider with 768 dimensions', () => {
    const provider = new OpenAIEmbeddingProvider();
    expect(provider.name).toBe('openai');
    expect(provider.dimension).toBe(768);
  });

  it('should initialize OpenAILLMProvider with default model and custom model overrides', () => {
    const defaultProvider = new OpenAILLMProvider();
    expect(defaultProvider.name).toBe('openai');
    expect(defaultProvider.model).toBe('gpt-4o-mini');

    const gpt4oProvider = new OpenAILLMProvider('gpt-4o');
    expect(gpt4oProvider.model).toBe('gpt-4o');

    const o1Provider = new OpenAILLMProvider('o1-mini');
    expect(o1Provider.model).toBe('o1-mini');
  });

  it('should resolve OpenAI providers dynamically in factory with model overrides', () => {
    const defaultLLM = getLLMProvider('openai');
    expect(defaultLLM.name).toBe('openai');
    expect(defaultLLM.model).toBe('gpt-4o-mini');

    const customLLM = getLLMProvider('openai:gpt-4o');
    expect(customLLM.name).toBe('openai');
    expect(customLLM.model).toBe('gpt-4o');

    const reasoningLLM = getLLMProvider('openai:o1-mini');
    expect(reasoningLLM.name).toBe('openai');
    expect(reasoningLLM.model).toBe('o1-mini');

    const embedding = getEmbeddingProvider('openai');
    expect(embedding.name).toBe('openai');
    expect(embedding.dimension).toBe(768);
  });

  it('should report unconfigured health check gracefully when OPENAI_API_KEY is unset', async () => {
    const embedding = new OpenAIEmbeddingProvider();
    const embedHealth = await embedding.checkHealth();
    expect(embedHealth.ok).toBe(false);
    expect(embedHealth.message).toContain('OPENAI_API_KEY');

    const llm = new OpenAILLMProvider();
    const llmHealth = await llm.checkHealth();
    expect(llmHealth.ok).toBe(false);
    expect(llmHealth.message).toContain('OPENAI_API_KEY');
  });

  it('should aggregate OpenAI status in getProviderStatuses()', async () => {
    const statuses = await getProviderStatuses();
    expect(statuses.openai).toBeDefined();
    expect(statuses.openai.chatModel).toBe('gpt-4o-mini');
    expect(statuses.openai.embedModel).toBe('text-embedding-3-small');
    expect(statuses.openai.supportedChatModels).toContain('gpt-4o');
    expect(statuses.openai.supportedChatModels).toContain('gpt-4o-mini');
    expect(statuses.openai.supportedChatModels).toContain('o1-mini');
    expect(statuses.openai.supportedEmbedModels).toContain('text-embedding-3-small');
  });
});
