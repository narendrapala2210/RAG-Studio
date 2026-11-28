import OpenAI from 'openai';
import { appConfig } from '../../config';
import { EmbeddingProvider, LLMProvider } from './types.provider';

export class OpenAIEmbeddingProvider implements EmbeddingProvider {
  name = 'openai';
  dimension = 768; // Matryoshka Representation Learning reduced to match 768-dim Qdrant store
  private client: OpenAI | null = null;
  private model: string;

  constructor(modelOverride?: string) {
    this.model = modelOverride || appConfig.providers.openai.embedModel;
    if (appConfig.providers.openai.apiKey && appConfig.providers.openai.apiKey.trim() !== '') {
      this.client = new OpenAI({
        apiKey: appConfig.providers.openai.apiKey,
        baseURL: appConfig.providers.openai.baseUrl,
      });
    }
  }

  private getClient(): OpenAI {
    if (!this.client) {
      if (appConfig.providers.openai.apiKey && appConfig.providers.openai.apiKey.trim() !== '') {
        this.client = new OpenAI({
          apiKey: appConfig.providers.openai.apiKey,
          baseURL: appConfig.providers.openai.baseUrl,
        });
      } else {
        throw new Error('OPENAI_API_KEY is missing. Please set it in your .env file.');
      }
    }
    return this.client;
  }

  async embedText(text: string): Promise<number[]> {
    const client = this.getClient();
    const res = await client.embeddings.create({
      model: this.model,
      input: text,
      dimensions: this.dimension,
    });
    return res.data[0].embedding;
  }

  async embedBatch(texts: string[]): Promise<number[][]> {
    if (texts.length === 0) return [];
    const client = this.getClient();

    // Batch in groups of 25 to respect token and request limits
    const results: number[][] = [];
    const batchSize = 25;

    for (let i = 0; i < texts.length; i += batchSize) {
      const slice = texts.slice(i, i + batchSize);
      const res = await client.embeddings.create({
        model: this.model,
        input: slice,
        dimensions: this.dimension,
      });
      // Sort in order of original input index
      const batchEmbeddings = res.data
        .sort((a, b) => a.index - b.index)
        .map((item) => item.embedding);
      results.push(...batchEmbeddings);
    }

    return results;
  }

  async checkHealth(): Promise<{ ok: boolean; message?: string }> {
    if (!appConfig.providers.openai.apiKey || appConfig.providers.openai.apiKey.trim() === '') {
      return { ok: false, message: 'OPENAI_API_KEY is not configured in .env' };
    }
    try {
      await this.embedText('test');
      return { ok: true, message: `Connected to OpenAI Embeddings (${this.model}, 768 dims)` };
    } catch (err: any) {
      return { ok: false, message: err.message || 'Failed to connect to OpenAI Embeddings API' };
    }
  }
}

export class OpenAILLMProvider implements LLMProvider {
  name = 'openai';
  model: string;
  private client: OpenAI | null = null;

  constructor(modelOverride?: string) {
    this.model = modelOverride || appConfig.providers.openai.chatModel;
    if (appConfig.providers.openai.apiKey && appConfig.providers.openai.apiKey.trim() !== '') {
      this.client = new OpenAI({
        apiKey: appConfig.providers.openai.apiKey,
        baseURL: appConfig.providers.openai.baseUrl,
      });
    }
  }

  private getClient(): OpenAI {
    if (!this.client) {
      if (appConfig.providers.openai.apiKey && appConfig.providers.openai.apiKey.trim() !== '') {
        this.client = new OpenAI({
          apiKey: appConfig.providers.openai.apiKey,
          baseURL: appConfig.providers.openai.baseUrl,
        });
      } else {
        throw new Error('OPENAI_API_KEY is missing. Please set it in your .env file.');
      }
    }
    return this.client;
  }

  async generateStream(
    prompt: string,
    context: string,
    onToken: (token: string) => void
  ): Promise<string> {
    const client = this.getClient();
    let fullAnswer = '';

    const isReasoningModel = this.model.startsWith('o1');

    const messages: OpenAI.Chat.Completions.ChatCompletionMessageParam[] = isReasoningModel
      ? [
          {
            role: 'user',
            content: `You are an expert AI assistant answering questions based strictly on the provided context.\n\nContext:\n${context}\n\nQuestion: ${prompt}\n\nAnswer:`,
          },
        ]
      : [
          {
            role: 'system',
            content:
              'You are a helpful, accurate, and concise AI assistant for an enterprise RAG knowledge base. ' +
              'Answer the user question using ONLY the provided context snippets. ' +
              'If the context does not contain enough information to answer, politely state that the information is not in the uploaded documents. ' +
              'Do not hallucinate or make assumptions.\n\n' +
              `Context:\n${context}`,
          },
          {
            role: 'user',
            content: prompt,
          },
        ];

    const stream = await client.chat.completions.create({
      model: this.model,
      messages,
      stream: true,
      temperature: isReasoningModel ? 1 : 0.2, // Reasoning models (o1) only support temperature=1
    });

    for await (const chunk of stream) {
      const delta = chunk.choices[0]?.delta?.content || '';
      if (delta) {
        fullAnswer += delta;
        onToken(delta);
      }
    }

    return fullAnswer;
  }

  async checkHealth(): Promise<{ ok: boolean; message?: string }> {
    if (!appConfig.providers.openai.apiKey || appConfig.providers.openai.apiKey.trim() === '') {
      return { ok: false, message: 'OPENAI_API_KEY is not configured in .env' };
    }
    try {
      const client = this.getClient();
      await client.models.list();
      return { ok: true, message: `Connected to OpenAI (${this.model})` };
    } catch (err: any) {
      return { ok: false, message: err.message || 'Failed to connect to OpenAI API' };
    }
  }
}
