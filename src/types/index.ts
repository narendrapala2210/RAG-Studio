export interface UserContext {
  userId: string;
  tenantId: string;
}

export interface SearchFilter {
  tenantId?: string;
  userId?: string;
}

export interface DocumentChunk {
  id: string;
  documentId: string;
  tenantId: string;
  userId: string;
  filename: string;
  chunkIndex: number;
  totalChunks: number;
  text: string;
  vector?: number[];
  metadata?: Record<string, any>;
}

export interface SearchResult {
  chunk: DocumentChunk;
  score: number; // 0 to 1, higher is more similar
}

export interface IngestionResult {
  documentId: string;
  tenantId: string;
  userId: string;
  filename: string;
  chunksCount: number;
  charCount: number;
  embeddingProvider: string;
  vectorStore: string;
  processingTimeMs: number;
}

export interface Citation {
  documentId: string;
  tenantId: string;
  filename: string;
  chunkIndex: number;
  snippet: string;
  score: number;
}

export interface StreamEvent {
  event: 'init' | 'citations' | 'delta' | 'done' | 'error';
  data: any;
}

export type LLMProviderType = 'gemini' | 'ollama';
export type VectorStoreType = 'local' | 'qdrant';

export interface ProviderStatus {
  llm: {
    available: LLMProviderType[];
    active: LLMProviderType;
    details: Record<LLMProviderType, { configured: boolean; model: string; message?: string }>;
  };
  vectorStore: {
    available: VectorStoreType[];
    active: VectorStoreType;
    details: Record<VectorStoreType, { configured: boolean; message?: string }>;
  };
}
