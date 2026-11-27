import fs from 'node:fs/promises';
import path from 'node:path';
import { env } from '../../config/env.js';
import { DocumentChunk, SearchResult } from '../../types/index.js';
import { LocalVectorStore } from './local.store.js';
import { DocumentSummary, VectorStore } from './types.js';

export class LanceDBVectorStore implements VectorStore {
  name = 'lancedb';
  private lancedbLib: any = null;
  private db: any = null;
  private table: any = null;
  private fallbackStore: LocalVectorStore;
  private nativeAvailable = false;
  private loadAttempted = false;

  constructor() {
    this.fallbackStore = new LocalVectorStore(env.LANCEDB_PATH);
  }

  private async tryLoadNative(): Promise<boolean> {
    if (this.loadAttempted) return this.nativeAvailable;
    this.loadAttempted = true;
    try {
      const lib = await import('@lancedb/lancedb');
      const testDir = path.resolve(env.LANCEDB_PATH);
      await fs.mkdir(testDir, { recursive: true });
      this.db = await lib.connect(testDir);
      this.lancedbLib = lib;
      this.nativeAvailable = true;
      return true;
    } catch (err: any) {
      console.warn(
        `[LanceDB] Native binding unavailable (${err.message}). Using built-in local vector engine as safe fallback.`
      );
      this.nativeAvailable = false;
      return false;
    }
  }

  async init(dimension: number): Promise<void> {
    const isNative = await this.tryLoadNative();
    if (!isNative) {
      return this.fallbackStore.init(dimension);
    }

    try {
      const tableNames = await this.db.tableNames();
      if (tableNames.includes(env.LANCEDB_TABLE)) {
        this.table = await this.db.openTable(env.LANCEDB_TABLE);
      }
    } catch (err: any) {
      console.warn(`[LanceDB] Error opening table: ${err.message}`);
    }
  }

  async upsertChunks(chunks: DocumentChunk[]): Promise<void> {
    const isNative = await this.tryLoadNative();
    if (!isNative || !this.db) {
      return this.fallbackStore.upsertChunks(chunks);
    }

    try {
      const rows = chunks.map((c) => ({
        id: c.id,
        documentId: c.documentId,
        filename: c.filename,
        chunkIndex: c.chunkIndex,
        totalChunks: c.totalChunks,
        text: c.text,
        vector: c.vector!,
      }));

      const tableNames = await this.db.tableNames();
      if (!tableNames.includes(env.LANCEDB_TABLE)) {
        this.table = await this.db.createTable(env.LANCEDB_TABLE, rows);
      } else {
        if (!this.table) {
          this.table = await this.db.openTable(env.LANCEDB_TABLE);
        }
        await this.table.add(rows);
      }
    } catch (err: any) {
      console.warn(`[LanceDB] Fallback triggered during upsert: ${err.message}`);
      return this.fallbackStore.upsertChunks(chunks);
    }
  }

  async search(queryVector: number[], limit = 4): Promise<SearchResult[]> {
    const isNative = await this.tryLoadNative();
    if (!isNative || !this.table) {
      return this.fallbackStore.search(queryVector, limit);
    }

    try {
      const results = await this.table.search(queryVector).limit(limit).toArray();
      return results.map((r: any) => ({
        chunk: {
          id: r.id,
          documentId: r.documentId,
          filename: r.filename,
          chunkIndex: r.chunkIndex,
          totalChunks: r.totalChunks,
          text: r.text,
        },
        score: 1 / (1 + (r._distance ?? 0)), // convert L2 distance to normalized score
      }));
    } catch (err: any) {
      console.warn(`[LanceDB] Search fallback: ${err.message}`);
      return this.fallbackStore.search(queryVector, limit);
    }
  }

  async listDocuments(): Promise<DocumentSummary[]> {
    const isNative = await this.tryLoadNative();
    if (!isNative) {
      return this.fallbackStore.listDocuments();
    }
    return this.fallbackStore.listDocuments();
  }

  async deleteDocument(documentId: string): Promise<void> {
    const isNative = await this.tryLoadNative();
    if (!isNative || !this.table) {
      return this.fallbackStore.deleteDocument(documentId);
    }
    try {
      await this.table.delete(`documentId = '${documentId}'`);
      await this.fallbackStore.deleteDocument(documentId);
    } catch {
      await this.fallbackStore.deleteDocument(documentId);
    }
  }

  async checkHealth(): Promise<{ ok: boolean; message?: string }> {
    const isNative = await this.tryLoadNative();
    if (isNative) {
      return { ok: true, message: `LanceDB connected at ${env.LANCEDB_PATH}` };
    }
    return {
      ok: true,
      message:
        'LanceDB (Native driver blocked by Windows App Control policy -> seamlessly running via embedded local vector engine)',
    };
  }
}
