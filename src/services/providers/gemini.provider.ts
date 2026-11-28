import { GoogleGenerativeAI } from '@google/generative-ai';
import { appConfig } from '../../config/index.js';
import { EmbeddingProvider, LLMProvider } from './types.provider.js';

export class GeminiEmbeddingProvider implements EmbeddingProvider {
  name = 'gemini';
  dimension = 768; // text-embedding-004 standard dimension
  private ai: GoogleGenerativeAI | null = null;

  constructor() {
    if (appConfig.providers.gemini.apiKey && appConfig.providers.gemini.apiKey.trim() !== '') {
      this.ai = new GoogleGenerativeAI(appConfig.providers.gemini.apiKey);
    }
  }

  private getClient(): GoogleGenerativeAI {
    if (!this.ai) {
      if (appConfig.providers.gemini.apiKey && appConfig.providers.gemini.apiKey.trim() !== '') {
        this.ai = new GoogleGenerativeAI(appConfig.providers.gemini.apiKey);
      } else {
        throw new Error('GEMINI_API_KEY is missing. Please set it in your .env file.');
      }
    }
    return this.ai;
  }

  async embedText(text: string): Promise<number[]> {
    const ai = this.getClient();
    const model = ai.getGenerativeModel({ model: appConfig.providers.gemini.embedModel });
    const result = await model.embedContent(text);
    return result.embedding.values;
  }

  async embedBatch(texts: string[]): Promise<number[][]> {
    const ai = this.getClient();
    const model = ai.getGenerativeModel({ model: appConfig.providers.gemini.embedModel });
    
    // Batch in groups of 10 to avoid API rate limits
    const results: number[][] = [];
    const batchSize = 10;
    for (let i = 0; i < texts.length; i += batchSize) {
      const slice = texts.slice(i, i + batchSize);
      const batchPromises = slice.map((text) =>
        model.embedContent(text).then((res) => res.embedding.values)
      );
      const batchEmbeddings = await Promise.all(batchPromises);
      results.push(...batchEmbeddings);
    }
    return results;
  }

  async checkHealth(): Promise<{ ok: boolean; message?: string }> {
    if (!appConfig.providers.gemini.apiKey || appConfig.providers.gemini.apiKey.trim() === '') {
      return { ok: false, message: 'GEMINI_API_KEY is not configured in .env' };
    }
    try {
      await this.embedText('test');
      return { ok: true, message: `Connected to Gemini (${appConfig.providers.gemini.embedModel})` };
    } catch (err: any) {
      return { ok: false, message: err.message || 'Failed to connect to Gemini API' };
    }
  }
}

export class GeminiLLMProvider implements LLMProvider {
  name = 'gemini';
  model = appConfig.providers.gemini.chatModel;
  private ai: GoogleGenerativeAI | null = null;

  constructor() {
    if (appConfig.providers.gemini.apiKey && appConfig.providers.gemini.apiKey.trim() !== '') {
      this.ai = new GoogleGenerativeAI(appConfig.providers.gemini.apiKey);
    }
  }

  private getClient(): GoogleGenerativeAI {
    if (!this.ai) {
      if (appConfig.providers.gemini.apiKey && appConfig.providers.gemini.apiKey.trim() !== '') {
        this.ai = new GoogleGenerativeAI(appConfig.providers.gemini.apiKey);
      } else {
        throw new Error('GEMINI_API_KEY is missing. Please set it in your .env file.');
      }
    }
    return this.ai;
  }

  async generateStream(
    prompt: string,
    context: string,
    onToken: (token: string) => void
  ): Promise<string> {
    const ai = this.getClient();
    const model = ai.getGenerativeModel({
      model: this.model,
      systemInstruction:
        'You are a precise, helpful AI assistant. Answer the user question strictly using the provided context. ' +
        'If the answer cannot be found in the context, explicitly state that the documents do not provide this information. ' +
        'Always cite which source and chunk you referenced.',
    });

    const fullPrompt = `=== CONTEXT ===\n${context}\n===============\n\nUser Question: ${prompt}\n\nPlease provide a clear, accurate response based solely on the context above.`;

    const result = await model.generateContentStream(fullPrompt);
    let fullText = '';
    for await (const chunk of result.stream) {
      const text = chunk.text();
      fullText += text;
      onToken(text);
    }

    return fullText;
  }

  async checkHealth(): Promise<{ ok: boolean; message?: string }> {
    if (!appConfig.providers.gemini.apiKey || appConfig.providers.gemini.apiKey.trim() === '') {
      return { ok: false, message: 'GEMINI_API_KEY is not configured in .env' };
    }
    return { ok: true, message: `Gemini configured with ${this.model}` };
  }
}
