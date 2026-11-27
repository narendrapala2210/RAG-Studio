export interface EmbeddingProvider {
  name: string;
  dimension: number;
  embedText(text: string): Promise<number[]>;
  embedBatch(texts: string[]): Promise<number[][]>;
  checkHealth(): Promise<{ ok: boolean; message?: string }>;
}

export interface LLMProvider {
  name: string;
  model: string;
  generateStream(
    prompt: string,
    context: string,
    onToken: (token: string) => void
  ): Promise<string>;
  checkHealth(): Promise<{ ok: boolean; message?: string }>;
}
