import { QdrantClient } from '@qdrant/js-client-rest';
import { appConfig } from '../../config';
import { DocumentChunk, SearchFilter, SearchResult } from '../../types';
import { DocumentSummary, VectorStore } from './types.vectorstore';

export class QdrantVectorStore implements VectorStore {
  name = 'qdrant';
  private client: QdrantClient;
  private collectionName: string;
  private initialized = false;

  constructor() {
    this.collectionName = appConfig.vectorStore.qdrant.collection;
    this.client = new QdrantClient({
      url: appConfig.vectorStore.qdrant.url,
      apiKey: appConfig.vectorStore.qdrant.apiKey && appConfig.vectorStore.qdrant.apiKey.trim() !== '' ? appConfig.vectorStore.qdrant.apiKey : undefined,
      checkCompatibility: false,
    });
  }

  async init(dimension: number): Promise<void> {
    if (this.initialized) return;
    try {
      const collections = await this.client.getCollections();
      const exists = collections.collections.some((c) => c.name === this.collectionName);

      if (!exists) {
        await this.client.createCollection(this.collectionName, {
          vectors: {
            size: dimension,
            distance: 'Cosine',
          },
        });
      }
      this.initialized = true;
    } catch (err: any) {
      console.error('Failed to init Qdrant collection:', err);
      throw err;
    }
  }

  async upsertChunks(chunks: DocumentChunk[]): Promise<void> {
    if (chunks.length === 0) return;
    const dim = chunks[0].vector?.length || 768;
    await this.init(dim);

    const points = chunks.map((chunk) => {
      // Clean chunk.id to 32 hex/alnum chars for a valid deterministic UUID
      const idStr = chunk.id.replace(/[^a-zA-Z0-9-]/g, '').slice(0, 32);
      // Generate a reproducible pseudo UUID format 8-4-4-4-12
      const padded = (idStr + '00000000000000000000000000000000').slice(0, 32);
      const uuid = `${padded.slice(0, 8)}-${padded.slice(8, 12)}-${padded.slice(12, 16)}-${padded.slice(16, 20)}-${padded.slice(20, 32)}`;

      return {
        id: uuid,
        vector: chunk.vector!,
        payload: {
          chunkId: chunk.id,
          documentId: chunk.documentId,
          userId: chunk.userId || 'default_user',
          filename: chunk.filename,
          chunkIndex: chunk.chunkIndex,
          totalChunks: chunk.totalChunks,
          text: chunk.text,
          parentId: chunk.parentId,
          parentText: chunk.parentText,
          metadata: chunk.metadata || {},
        },
      };
    });

    await this.client.upsert(this.collectionName, {
      wait: true,
      points,
    });
  }

  async search(queryVector: number[], limit = 4, filter?: SearchFilter): Promise<SearchResult[]> {
    await this.init(queryVector.length);

    const qdrantFilter: any = {};
    const mustConditions: any[] = [];

    if (filter?.userId) {
      mustConditions.push({ key: 'userId', match: { value: filter.userId } });
    }
    if (mustConditions.length > 0) {
      qdrantFilter.must = mustConditions;
    }

    const response = await this.client.query(this.collectionName, {
      query: queryVector,
      limit,
      filter: mustConditions.length > 0 ? qdrantFilter : undefined,
      with_payload: true,
    });

    return response.points.map((hit: any) => {
      const payload = hit.payload as any;
      return {
        chunk: {
          id: payload.chunkId,
          documentId: payload.documentId,
          userId: payload.userId || 'default_user',
          filename: payload.filename,
          chunkIndex: payload.chunkIndex,
          totalChunks: payload.totalChunks,
          text: payload.text,
          parentId: payload.parentId,
          parentText: payload.parentText,
          metadata: payload.metadata,
        },
        score: hit.score,
      };
    });
  }

  async listDocuments(filter?: SearchFilter): Promise<DocumentSummary[]> {
    try {
      await this.init(768);
      const scrollFilter: any = {};
      if (filter?.userId) {
        scrollFilter.must = [{ key: 'userId', match: { value: filter.userId } }];
      }

      // Scroll through collection to aggregate document stats
      const scrollRes = await this.client.scroll(this.collectionName, {
        limit: 1000,
        filter: filter?.userId ? scrollFilter : undefined,
        with_payload: true,
      });

      const map = new Map<string, { filename: string; userId: string; chunkCount: number; totalChars: number }>();
      for (const point of scrollRes.points) {
        const payload = point.payload as any;
        if (!payload) continue;
        const docId = payload.documentId;
        const existing = map.get(docId) || {
          filename: payload.filename,
          userId: payload.userId || 'default_user',
          chunkCount: 0,
          totalChars: 0,
        };
        existing.chunkCount += 1;
        existing.totalChars += (payload.text || '').length;
        map.set(docId, existing);
      }

      return Array.from(map.entries()).map(([documentId, val]) => ({
        documentId,
        filename: val.filename,
        userId: val.userId,
        chunkCount: val.chunkCount,
        totalChars: val.totalChars,
      }));
    } catch {
      return [];
    }
  }

  async deleteDocument(documentId: string, filter?: SearchFilter): Promise<void> {
    await this.init(768);
    const mustConditions: any[] = [{ key: 'documentId', match: { value: documentId } }];
    if (filter?.userId) {
      mustConditions.push({ key: 'userId', match: { value: filter.userId } });
    }

    await this.client.delete(this.collectionName, {
      filter: {
        must: mustConditions,
      },
    });
  }

  async checkHealth(): Promise<{ ok: boolean; message?: string }> {
    try {
      const collections = await this.client.getCollections();
      return {
        ok: true,
        message: `Connected to Qdrant at ${appConfig.vectorStore.qdrant.url} (${collections.collections.length} collections)`,
      };
    } catch (err: any) {
      return {
        ok: false,
        message: `Qdrant not reachable at ${appConfig.vectorStore.qdrant.url}. Ensure Qdrant is running or use Local store.`,
      };
    }
  }
}
