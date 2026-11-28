import { DocumentChunk, SearchFilter, SearchResult } from '../../types/index.js';

export interface DocumentSummary {
  documentId: string;
  tenantId: string;
  userId: string;
  filename: string;
  chunkCount: number;
  totalChars: number;
}

export interface VectorStore {
  name: string;
  init(dimension: number): Promise<void>;
  upsertChunks(chunks: DocumentChunk[]): Promise<void>;
  search(queryVector: number[], limit: number, filter?: SearchFilter): Promise<SearchResult[]>;
  listDocuments(filter?: SearchFilter): Promise<DocumentSummary[]>;
  deleteDocument(documentId: string, filter?: SearchFilter): Promise<void>;
  checkHealth(): Promise<{ ok: boolean; message?: string }>;
}
