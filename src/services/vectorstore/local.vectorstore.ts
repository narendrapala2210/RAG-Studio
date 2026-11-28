import fs from 'node:fs/promises';
import path from 'node:path';
import { DocumentChunk, SearchFilter, SearchResult } from '../../types';
import { DocumentSummary, VectorStore } from './types.vectorstore';

function cosineSimilarity(vecA: number[], vecB: number[]): number {
  if (vecA.length !== vecB.length) return 0;
  let dotProduct = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < vecA.length; i++) {
    dotProduct += vecA[i] * vecB[i];
    normA += vecA[i] * vecA[i];
    normB += vecB[i] * vecB[i];
  }
  if (normA === 0 || normB === 0) return 0;
  return dotProduct / (Math.sqrt(normA) * Math.sqrt(normB));
}

export class LocalVectorStore implements VectorStore {
  name = 'local';
  private filePath: string;
  private chunks: DocumentChunk[] = [];
  private initialized = false;

  constructor(storageDir = './data') {
    this.filePath = path.join(storageDir, 'local_vectors.json');
  }

  async init(dimension: number): Promise<void> {
    if (this.initialized) return;
    try {
      const dir = path.dirname(this.filePath);
      await fs.mkdir(dir, { recursive: true });
      try {
        const raw = await fs.readFile(this.filePath, 'utf-8');
        this.chunks = JSON.parse(raw);
      } catch {
        this.chunks = [];
        await fs.writeFile(this.filePath, JSON.stringify(this.chunks, null, 2));
      }
      this.initialized = true;
    } catch (err: any) {
      console.error('Failed to initialize LocalVectorStore:', err);
      throw err;
    }
  }

  private async save(): Promise<void> {
    await fs.writeFile(this.filePath, JSON.stringify(this.chunks, null, 2));
  }

  async upsertChunks(newChunks: DocumentChunk[]): Promise<void> {
    await this.init(0);
    // Remove existing chunks with same ID if any
    const newIds = new Set(newChunks.map((c) => c.id));
    this.chunks = this.chunks.filter((c) => !newIds.has(c.id));
    this.chunks.push(...newChunks);
    await this.save();
  }

  async search(queryVector: number[], limit = 4, filter?: SearchFilter): Promise<SearchResult[]> {
    await this.init(0);
    const scored: SearchResult[] = [];

    for (const chunk of this.chunks) {
      if (!chunk.vector || chunk.vector.length === 0) continue;

      // Strict User isolation filter
      if (filter?.userId && (chunk.userId || 'default_user') !== filter.userId) {
        continue;
      }

      const score = cosineSimilarity(queryVector, chunk.vector);
      scored.push({ chunk, score });
    }

    scored.sort((a, b) => b.score - a.score);
    return scored.slice(0, limit);
  }

  async listDocuments(filter?: SearchFilter): Promise<DocumentSummary[]> {
    await this.init(0);
    const map = new Map<string, { filename: string; userId: string; chunkCount: number; totalChars: number }>();
    for (const chunk of this.chunks) {
      if (filter?.userId && (chunk.userId || 'default_user') !== filter.userId) {
        continue;
      }

      const existing = map.get(chunk.documentId) || {
        filename: chunk.filename,
        userId: chunk.userId || 'default_user',
        chunkCount: 0,
        totalChars: 0,
      };
      existing.chunkCount += 1;
      existing.totalChars += chunk.text.length;
      map.set(chunk.documentId, existing);
    }

    return Array.from(map.entries()).map(([documentId, val]) => ({
      documentId,
      filename: val.filename,
      userId: val.userId,
      chunkCount: val.chunkCount,
      totalChars: val.totalChars,
    }));
  }

  async deleteDocument(documentId: string, filter?: SearchFilter): Promise<void> {
    await this.init(0);
    this.chunks = this.chunks.filter((c) => {
      if (c.documentId !== documentId) return true;
      if (filter?.userId && c.userId && c.userId !== filter.userId) return true;
      return false;
    });
    await this.save();
  }

  async count(filter?: SearchFilter): Promise<number> {
    await this.init(0);
    if (!filter?.userId) {
      return this.chunks.length;
    }
    return this.chunks.filter((c) => (c.userId || 'default_user') === filter.userId).length;
  }

  async checkHealth(): Promise<{ ok: boolean; message?: string }> {
    return {
      ok: true,
      message: `Local persistent vector store active (${this.chunks.length} chunks indexed)`,
    };
  }
}
