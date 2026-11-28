import { Ollama } from 'ollama';
import { appConfig } from '../../config/index.js';
import { EmbeddingProvider, LLMProvider } from './types.provider.js';

export class OllamaEmbeddingProvider implements EmbeddingProvider {
  name = 'ollama';
  dimension = 768; // nomic-embed-text is 768 dims (all-minilm is 384)
  private client: Ollama;

  constructor() {
    this.client = new Ollama({ host: appConfig.providers.ollama.baseUrl });
  }

  async embedText(text: string): Promise<number[]> {
    const response = await this.client.embeddings({
      model: appConfig.providers.ollama.embedModel,
      prompt: text,
    });
    this.dimension = response.embedding.length;
    return response.embedding;
  }

  async embedBatch(texts: string[]): Promise<number[][]> {
    const results: number[][] = [];
    for (const text of texts) {
      const emb = await this.embedText(text);
      results.push(emb);
    }
    return results;
  }

  async checkHealth(): Promise<{ ok: boolean; message?: string }> {
    try {
      const models = await this.client.list();
      const hasEmbed = models.models.some((m) =>
        m.name.includes(appConfig.providers.ollama.embedModel)
      );
      if (!hasEmbed) {
        return {
          ok: false,
          message: `Ollama is reachable, but embedding model '${appConfig.providers.ollama.embedModel}' is not pulled. Run: ollama pull ${appConfig.providers.ollama.embedModel}`,
        };
      }
      return {
        ok: true,
        message: `Connected to Ollama at ${appConfig.providers.ollama.baseUrl} (${appConfig.providers.ollama.embedModel})`,
      };
    } catch (err: any) {
      return {
        ok: false,
        message: `Ollama not reachable at ${appConfig.providers.ollama.baseUrl}. Ensure Ollama is running.`,
      };
    }
  }
}

export class OllamaLLMProvider implements LLMProvider {
  name = 'ollama';
  model = appConfig.providers.ollama.chatModel;
  private client: Ollama;

  constructor() {
    this.client = new Ollama({ host: appConfig.providers.ollama.baseUrl });
  }

  async generateStream(
    prompt: string,
    context: string,
    onToken: (token: string) => void
  ): Promise<string> {
    const systemPrompt =
      'You are a precise, helpful AI assistant. Answer the user question strictly using the provided context. ' +
      'If the answer cannot be found in the context, explicitly state that the documents do not provide this information. ' +
      'Always cite which source and chunk you referenced.';

    const userPrompt = `=== CONTEXT ===\n${context}\n===============\n\nUser Question: ${prompt}\n\nPlease provide a clear, accurate response based solely on the context above.`;

    const stream = await this.client.chat({
      model: this.model,
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ],
      stream: true,
    });

    let fullText = '';
    for await (const chunk of stream) {
      const token = chunk.message.content;
      fullText += token;
      onToken(token);
    }

    return fullText;
  }

  async checkHealth(): Promise<{ ok: boolean; message?: string }> {
    try {
      const models = await this.client.list();
      const hasModel = models.models.some((m) =>
        m.name.includes(this.model)
      );
      if (!hasModel) {
        return {
          ok: false,
          message: `Ollama reachable, but model '${this.model}' is not pulled. Run: ollama pull ${this.model}`,
        };
      }
      return { ok: true, message: `Ollama ready with ${this.model}` };
    } catch (err: any) {
      return {
        ok: false,
        message: `Ollama not reachable at ${appConfig.providers.ollama.baseUrl}`,
      };
    }
  }
}
