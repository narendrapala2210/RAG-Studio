import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import { appConfig } from '../../config';
import { Citation, DocumentChunk, IngestionResult, SearchResult, UserContext } from '../../types';
import { getEmbeddingProvider, getLLMProvider } from '../providers';
import { getVectorStore } from '../vectorstore';
import { chunkText, extractTextFromFile, hierarchicalChunkText } from '../ingestion';
import { bm25Service, reciprocalRankFusion, rerankerService } from '../search';
import { queryCache } from '../cache';

export class RAGService {
  async ingestFile(
    filePath: string,
    originalFilename: string,
    options?: { llmProvider?: string; vectorStore?: string; userContext?: UserContext; useHierarchical?: boolean }
  ): Promise<IngestionResult> {
    const startTime = Date.now();
    const documentId = `doc_${crypto.randomUUID().slice(0, 8)}`;
    const userId = options?.userContext?.userId || 'default_user';

    const embeddingProvider = getEmbeddingProvider(options?.llmProvider);
    const vectorStore = getVectorStore(options?.vectorStore);

    // 1. Extract text
    const extracted = await extractTextFromFile(filePath, originalFilename);
    if (!extracted.text) {
      throw new Error('Extracted document is empty or could not be read.');
    }

    // 2. Chunk text with hierarchical small-to-big capability
    const chunks: DocumentChunk[] = options?.useHierarchical
      ? hierarchicalChunkText(extracted.text, documentId, originalFilename, {
          parentChunkSize: 1000,
          childChunkSize: 300,
          childOverlap: 50,
          userId,
        })
      : chunkText(extracted.text, documentId, originalFilename, {
          chunkSize: appConfig.ingestion.chunkSize,
          chunkOverlap: appConfig.ingestion.chunkOverlap,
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

    // 7. Invalidate user query cache
    await queryCache.invalidateUser(userId);

    // Clean up temporary uploaded file
    try {
      await fs.unlink(filePath);
    } catch {}

    const processingTimeMs = Date.now() - startTime;

    return {
      documentId,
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
      useReranker?: boolean;
    }
  ): Promise<SearchResult[]> {
    const topK = options?.topK || 4;
    const userId = options?.userContext?.userId || 'default_user';
    const useHybrid = options?.useHybrid ?? true;
    const useReranker = options?.useReranker ?? true;

    // Stage 1 candidate pool size (e.g. 16 or topK * 4)
    const candidateLimit = Math.max(topK * 4, 16);

    const embeddingProvider = getEmbeddingProvider(options?.llmProvider);
    const vectorStore = getVectorStore(options?.vectorStore);

    // 1. Embed query & perform Dense Vector Search
    const queryVector = await embeddingProvider.embedText(query);
    const denseResults = await vectorStore.search(queryVector, candidateLimit, { userId });

    let candidates: SearchResult[];

    // If hybrid is disabled, use dense results directly
    if (!useHybrid) {
      candidates = denseResults;
    } else {
      // 2. Perform Sparse BM25 Search
      const sparseResults = bm25Service.search(query, candidateLimit, userId);

      // If no BM25 matches yet, fall back cleanly to dense
      if (sparseResults.length === 0) {
        candidates = denseResults;
      } else {
        // 3. Fuse rankings with Reciprocal Rank Fusion (RRF)
        candidates = reciprocalRankFusion(denseResults, sparseResults, candidateLimit, {
          k: 60,
          denseWeight: 0.6,
          sparseWeight: 0.4,
        });
      }
    }

    // 4. Stage 2: Precision Cross-Encoder Reranking
    if (useReranker && candidates.length > 0) {
      return rerankerService.rerank(query, candidates, topK);
    }

    return candidates.slice(0, topK);
  }

  formatContext(results: SearchResult[]): { contextText: string; citations: Citation[] } {
    const citations: Citation[] = [];
    const contextBlocks: string[] = [];
    const seenParentIds = new Set<string>();

    for (let i = 0; i < results.length; i++) {
      const { chunk, score } = results[i];
      const snippet = chunk.text.slice(0, 180).replace(/\n/g, ' ') + '...';

      citations.push({
        documentId: chunk.documentId,
        userId: chunk.userId || 'default_user',
        filename: chunk.filename,
        chunkIndex: chunk.chunkIndex,
        snippet,
        score: Math.round(score * 100) / 100,
      });

      // Small-to-big retrieval: inject parent block if available, deduplicating across matching child chunks
      if (chunk.parentId && chunk.parentText) {
        if (!seenParentIds.has(chunk.parentId)) {
          seenParentIds.add(chunk.parentId);
          contextBlocks.push(
            `[Source ${contextBlocks.length + 1}: ${chunk.filename} (Section ${chunk.parentId})]\n${chunk.parentText}`
          );
        }
      } else {
        contextBlocks.push(
          `[Source ${contextBlocks.length + 1}: ${chunk.filename} (Chunk ${chunk.chunkIndex}/${chunk.totalChunks})]\n${chunk.text}`
        );
      }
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
      history?: { role: string; content: string }[];
      onCitations: (citations: Citation[]) => void;
      onToken: (token: string) => void;
    }
  ): Promise<{ fullText: string; citations: Citation[] }> {
    const userId = options.userContext?.userId || 'default_user';
    const llmName = options.llmProvider || appConfig.defaults.llmProvider;
    const storeName = options.vectorStore || appConfig.defaults.vectorStore;

    // 1. Check Query Cache (only if no conversation history to preserve turn continuity)
    if (!options.history || options.history.length === 0) {
      const cached = await queryCache.getCached(userId, llmName, storeName, question);
      if (cached) {
        options.onCitations(cached.citations);
        options.onToken(cached.answer);
        return { fullText: cached.answer, citations: cached.citations };
      }
    }

    const llm = getLLMProvider(options.llmProvider);
    const searchResults = await this.retrieveRelevantChunks(question, options);

    const { contextText, citations } = this.formatContext(searchResults);
    options.onCitations(citations);

    const historyBlock =
      options.history && options.history.length > 0
        ? `\n\n=== RECENT CONVERSATION HISTORY ===\n` +
          options.history.map((m) => `${m.role.toUpperCase()}: ${m.content}`).join('\n') +
          `\n===================================\n`
        : '';

    const combinedContext = historyBlock ? `${contextText}${historyBlock}` : contextText;
    const fullText = await llm.generateStream(question, combinedContext, options.onToken);

    // Save to Cache if output was generated and not a conversational multi-turn
    if (fullText && fullText.trim() && (!options.history || options.history.length === 0)) {
      await queryCache.setCached(userId, llmName, storeName, question, {
        answer: fullText,
        citations,
      });
    }

    return { fullText, citations };
  }
}

export const ragService = new RAGService();
