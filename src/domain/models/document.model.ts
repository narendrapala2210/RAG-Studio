export interface DocumentChunk {
  id: string;
  documentId: string;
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
  userId: string;
  filename: string;
  chunksCount: number;
  charCount: number;
  embeddingProvider: string;
  vectorStore: string;
  processingTimeMs: number;
}

export interface SearchFilter {
  userId?: string;
}
