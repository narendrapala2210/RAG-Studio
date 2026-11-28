import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import { env } from '../../config/env.js';
import { Citation, DocumentChunk, IngestionResult, SearchResult, UserContext } from '../../types/index.js';
import { getEmbeddingProvider, getLLMProvider } from '../providers/index.js';
import { getVectorStore } from '../vectorstore/index.js';
import { chunkText } from '../ingestion/chunker.js';
import { extractTextFromFile } from '../ingestion/extractor.js';
import { bm25Service } from '../search/bm25.service.js';
import { reciprocalRankFusion } from '../search/rrf.ranker.js';
import { queryCache } from '../cache/query.cache.js';

export class RAGService {
  async ingestFile(
    filePath: string,
    originalFilename: string,
    options?: { llmProvider?: string; vectorStore?: string; userContext?: UserContext }
  ): Promise<IngestionResult> {
    const startTime = Date.now();
    const documentId = `doc_${crypto.randomUUID().slice(0, 8)}`;
    const tenantId = options?.userContext?.tenantId || 'default_tenant';
    const userId = options?.userContext?.userId || 'default_user';

    const embeddingProvider = getEmbeddingProvider(options?.llmProvider);
    const vectorStore = getVectorStore(options?.vectorStore);

    // 1. Extract text
    const extracted = await extractTextFromFile(filePath, originalFilename);
    if (!extracted.text) {
      throw new Error('Extracted document is empty or could not be read.');
    }

    // 2. Chunk text with tenant context
    const chunks: DocumentChunk[] = chunkText(extracted.text, documentId, originalFilename, {
      chunkSize: env.CHUNK_SIZE,
      chunkOverlap: env.CHUNK_OVERLAP,
      tenantId,
      userId,
    });

    if (chunks.length === 0) {
      throw new Error('Document produced 0 chunks.');
    }

    // 3. Generate embeddings
    const texts = chunks.map((c) => c.text);
    const vectors = await embeddingProvider.embedBatch(texts);

    // 4. Attach vectors to chunks
    for (let i = 0; i < chunks.length; i++) {
      chunks[i].vector = vectors[i];
    }

    // 5. Store chunks in Vector Store (Dense)
    await vectorStore.upsertChunks(chunks);

    // 6. Index chunks into BM25 (Sparse Lexical)
    bm25Service.indexChunks(chunks);

    // 7. Invalidate tenant query cache
    await queryCache.invalidateTenant(tenantId);

    // Clean up temporary uploaded file
    try {
      await fs.unlink(filePath);
    } catch {}

    const processingTimeMs = Date.now() - startTime;

    return {
      documentId,
      tenantId,
      userId,
      filename: originalFilename,
      chunksCount: chunks.length,
      charCount: extracted.charCount,
      embeddingProvider: embeddingProvider.name,
      vectorStore: vectorStore.name,
      processingTimeMs,
    };
  }

  async retrieveRelevantChunks(
    query: string,
    options?: {
      llmProvider?: string;
      vectorStore?: string;
      topK?: number;
      userContext?: UserContext;
      useHybrid?: boolean;
    }
  ): Promise<SearchResult[]> {
    const topK = options?.topK || 4;
    const tenantId = options?.userContext?.tenantId || 'default_tenant';
    const userId = options?.userContext?.userId || 'default_user';
    const useHybrid = options?.useHybrid ?? true;

    const embeddingProvider = getEmbeddingProvider(options?.llmProvider);
    const vectorStore = getVectorStore(options?.vectorStore);

    // 1. Embed query & perform Dense Vector Search
    const queryVector = await embeddingProvider.embedText(query);
    const denseResults = await vectorStore.search(queryVector, topK * 2, { tenantId, userId });

    // If hybrid is disabled, return vector results directly
    if (!useHybrid) {
      return denseResults.slice(0, topK);
    }

    // 2. Perform Sparse BM25 Search
    const sparseResults = bm25Service.search(query, topK * 2, tenantId);

    // If no BM25 matches yet (e.g. fresh restart before re-indexing), fall back cleanly to dense
    if (sparseResults.length === 0) {
      return denseResults.slice(0, topK);
    }

    // 3. Fuse rankings with Reciprocal Rank Fusion (RRF)
    const fused = reciprocalRankFusion(denseResults, sparseResults, topK, {
      k: 60,
      denseWeight: 0.6,
      sparseWeight: 0.4,
    });

    return fused;
  }

  formatContext(results: SearchResult[]): { contextText: string; citations: Citation[] } {
    const citations: Citation[] = [];
    const contextBlocks: string[] = [];

    for (let i = 0; i < results.length; i++) {
      const { chunk, score } = results[i];
      const snippet = chunk.text.slice(0, 180).replace(/\n/g, ' ') + '...';

      citations.push({
        documentId: chunk.documentId,
        tenantId: chunk.tenantId || 'default_tenant',
        filename: chunk.filename,
        chunkIndex: chunk.chunkIndex,
        snippet,
        score: Math.round(score * 100) / 100,
      });

      contextBlocks.push(
        `[Source ${i + 1}: ${chunk.filename} (Chunk ${chunk.chunkIndex}/${chunk.totalChunks})]\n${chunk.text}`
      );
    }

    return {
      contextText: contextBlocks.join('\n\n---\n\n'),
      citations,
    };
  }

  async streamAnswer(
    question: string,
    options: {
      llmProvider?: string;
      vectorStore?: string;
      topK?: number;
      userContext?: UserContext;
      onCitations: (citations: Citation[]) => void;
      onToken: (token: string) => void;
    }
  ): Promise<{ fullText: string; citations: Citation[] }> {
    const tenantId = options.userContext?.tenantId || 'default_tenant';
    const llmName = options.llmProvider || env.DEFAULT_LLM_PROVIDER;
    const storeName = options.vectorStore || env.DEFAULT_VECTOR_STORE;

    // 1. Check Query Cache
    const cached = await queryCache.getCached(tenantId, llmName, storeName, question);
    if (cached) {
      options.onCitations(cached.citations);
      options.onToken(cached.answer);
      return { fullText: cached.answer, citations: cached.citations };
    }

    const llm = getLLMProvider(options.llmProvider);
    const searchResults = await this.retrieveRelevantChunks(question, options);

    const { contextText, citations } = this.formatContext(searchResults);
    options.onCitations(citations);

    const fullText = await llm.generateStream(question, contextText, options.onToken);

    // Save to Cache if output was generated
    if (fullText && fullText.trim()) {
      await queryCache.setCached(tenantId, llmName, storeName, question, {
        answer: fullText,
        citations,
      });
    }

    return { fullText, citations };
  }
}

export const ragService = new RAGService();
