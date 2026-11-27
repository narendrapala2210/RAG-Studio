import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import { env } from '../../config/env.js';
import { Citation, DocumentChunk, IngestionResult, SearchResult } from '../../types/index.js';
import { getEmbeddingProvider, getLLMProvider } from '../providers/index.js';
import { getVectorStore } from '../vectorstore/index.js';
import { chunkText } from '../ingestion/chunker.js';
import { extractTextFromFile } from '../ingestion/extractor.js';

export class RAGService {
  async ingestFile(
    filePath: string,
    originalFilename: string,
    options?: { llmProvider?: string; vectorStore?: string }
  ): Promise<IngestionResult> {
    const startTime = Date.now();
    const documentId = `doc_${crypto.randomUUID().slice(0, 8)}`;

    const embeddingProvider = getEmbeddingProvider(options?.llmProvider);
    const vectorStore = getVectorStore(options?.vectorStore);

    // 1. Extract text
    const extracted = await extractTextFromFile(filePath, originalFilename);
    if (!extracted.text) {
      throw new Error('Extracted document is empty or could not be read.');
    }

    // 2. Chunk text
    const chunks: DocumentChunk[] = chunkText(extracted.text, documentId, originalFilename, {
      chunkSize: env.CHUNK_SIZE,
      chunkOverlap: env.CHUNK_OVERLAP,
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

    // 5. Store chunks in Vector Store
    await vectorStore.upsertChunks(chunks);

    // Clean up temporary uploaded file
    try {
      await fs.unlink(filePath);
    } catch {}

    const processingTimeMs = Date.now() - startTime;

    return {
      documentId,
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
    options?: { llmProvider?: string; vectorStore?: string; topK?: number }
  ): Promise<SearchResult[]> {
    const topK = options?.topK || 4;
    const embeddingProvider = getEmbeddingProvider(options?.llmProvider);
    const vectorStore = getVectorStore(options?.vectorStore);

    // 1. Embed query
    const queryVector = await embeddingProvider.embedText(query);

    // 2. Similarity search
    const results = await vectorStore.search(queryVector, topK);
    return results;
  }

  formatContext(results: SearchResult[]): { contextText: string; citations: Citation[] } {
    const citations: Citation[] = [];
    const contextBlocks: string[] = [];

    for (let i = 0; i < results.length; i++) {
      const { chunk, score } = results[i];
      const snippet = chunk.text.slice(0, 180).replace(/\n/g, ' ') + '...';

      citations.push({
        documentId: chunk.documentId,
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
      onCitations: (citations: Citation[]) => void;
      onToken: (token: string) => void;
    }
  ): Promise<{ fullText: string; citations: Citation[] }> {
    const llm = getLLMProvider(options.llmProvider);
    const searchResults = await this.retrieveRelevantChunks(question, options);

    const { contextText, citations } = this.formatContext(searchResults);
    options.onCitations(citations);

    const fullText = await llm.generateStream(question, contextText, options.onToken);
    return { fullText, citations };
  }
}

export const ragService = new RAGService();
