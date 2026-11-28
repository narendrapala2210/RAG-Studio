import { DocumentChunk, SearchResult } from '../../types/index.js';

interface BM25Doc {
  chunk: DocumentChunk;
  tokens: string[];
  length: number;
}

export class BM25Service {
  private k1 = 1.2;
  private b = 0.75;

  // User-isolated indexes: userId -> list of BM25 documents
  private userDocs = new Map<string, BM25Doc[]>();

  private tokenize(text: string): string[] {
    return text
      .toLowerCase()
      .replace(/[^a-z0-9_\s]/g, ' ')
      .split(/\s+/)
      .filter((t) => t.length > 1);
  }

  indexChunks(chunks: DocumentChunk[]): void {
    for (const chunk of chunks) {
      const userId = chunk.userId || 'default_user';
      if (!this.userDocs.has(userId)) {
        this.userDocs.set(userId, []);
      }
      const docs = this.userDocs.get(userId)!;
      // Remove existing chunk if indexed
      const existingIdx = docs.findIndex((d) => d.chunk.id === chunk.id);
      const tokens = this.tokenize(chunk.text);
      const docItem: BM25Doc = {
        chunk,
        tokens,
        length: tokens.length,
      };

      if (existingIdx !== -1) {
        docs[existingIdx] = docItem;
      } else {
        docs.push(docItem);
      }
    }
  }

  removeDocument(documentId: string, userId = 'default_user'): void {
    const docs = this.userDocs.get(userId);
    if (!docs) return;
    this.userDocs.set(
      userId,
      docs.filter((d) => d.chunk.documentId !== documentId)
    );
  }

  search(query: string, limit = 4, userId = 'default_user'): SearchResult[] {
    const docs = this.userDocs.get(userId) || [];
    if (docs.length === 0) return [];

    const queryTokens = this.tokenize(query);
    if (queryTokens.length === 0) return [];

    const N = docs.length;
    const avgdl = docs.reduce((acc, d) => acc + d.length, 0) / N;

    // Calculate document frequencies (DF) for each query token
    const dfMap = new Map<string, number>();
    for (const token of queryTokens) {
      let count = 0;
      for (const doc of docs) {
        if (doc.tokens.includes(token)) {
          count++;
        }
      }
      dfMap.set(token, count);
    }

    const scored: { chunk: DocumentChunk; score: number }[] = [];

    for (const doc of docs) {
      let docScore = 0;
      // Term frequency in this doc
      const tfMap = new Map<string, number>();
      for (const t of doc.tokens) {
        tfMap.set(t, (tfMap.get(t) || 0) + 1);
      }

      for (const token of queryTokens) {
        const tf = tfMap.get(token) || 0;
        if (tf === 0) continue;

        const df = dfMap.get(token) || 0;
        // Standard Okapi BM25 IDF
        const idf = Math.log((N - df + 0.5) / (df + 0.5) + 1);
        const numerator = tf * (this.k1 + 1);
        const denominator = tf + this.k1 * (1 - this.b + this.b * (doc.length / (avgdl || 1)));

        docScore += idf * (numerator / denominator);
      }

      if (docScore > 0) {
        scored.push({ chunk: doc.chunk, score: docScore });
      }
    }

    scored.sort((a, b) => b.score - a.score);

    // Normalize BM25 scores to [0, 1] range for unified ranking
    const maxScore = scored.length > 0 ? scored[0].score : 1;
    return scored.slice(0, limit).map((s) => ({
      chunk: s.chunk,
      score: maxScore > 0 ? Math.min(1, s.score / maxScore) : 0,
    }));
  }
}

export const bm25Service = new BM25Service();
