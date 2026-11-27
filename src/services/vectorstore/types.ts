import { DocumentChunk, SearchResult } from '../../types/index.js';

export interface DocumentSummary {
  documentId: string;
  filename: string;
  chunkCount: number;
  totalChars: number;
}

export interface VectorStore {
  name: string;
  init(dimension: number): Promise<void>;
  upsertChunks(chunks: DocumentChunk[]): Promise<void>;
  search(queryVector: number[], limit: number): Promise<SearchResult[]>;
  listDocuments(): Promise<DocumentSummary[]>;
  deleteDocument(documentId: string): Promise<void>;
  checkHealth(): Promise<{ ok: boolean; message?: string }>;
}
