import { Job, Worker } from 'bullmq';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import { env } from '../config/env.js';
import { redisOptions } from '../config/redis.js';
import { IngestionJobData } from '../queues/ingestion.queue.js';
import { QUEUES } from '../queues/queue.constants.js';
import { chunkText } from '../services/ingestion/chunker.js';
import { extractTextFromFile } from '../services/ingestion/extractor.js';
import { getEmbeddingProvider } from '../services/providers/index.js';
import { getVectorStore } from '../services/vectorstore/index.js';
import { bm25Service } from '../services/search/bm25.service.js';
import { queryCache } from '../services/cache/query.cache.js';
import { DocumentChunk, IngestionResult } from '../types/index.js';

export function createIngestionWorker(): Worker<IngestionJobData, IngestionResult> {
  const worker = new Worker<IngestionJobData, IngestionResult>(
    QUEUES.INGESTION,
    async (job: Job<IngestionJobData>) => {
      const startTime = Date.now();
      const { filePath, originalFilename, llmProvider, vectorStore: storeName, tenantId = 'default_tenant', userId = 'default_user' } = job.data;
      const documentId = `doc_${crypto.randomUUID().slice(0, 8)}`;

      console.log(`[Worker:Ingestion] Starting job ${job.id} for file '${originalFilename}' [tenant: ${tenantId}]`);

      try {
        // Step 1: Extract Text
        await job.updateProgress({
          stage: 'extracting',
          percent: 15,
          message: `Extracting text from ${originalFilename}...`,
        });

        const extracted = await extractTextFromFile(filePath, originalFilename);
        if (!extracted.text) {
          throw new Error('Document produced empty text or could not be parsed.');
        }

        // Step 2: Chunk Text
        await job.updateProgress({
          stage: 'chunking',
          percent: 35,
          message: `Chunking text into segments (size: ${env.CHUNK_SIZE}, overlap: ${env.CHUNK_OVERLAP})...`,
        });

        const chunks: DocumentChunk[] = chunkText(extracted.text, documentId, originalFilename, {
          chunkSize: env.CHUNK_SIZE,
          chunkOverlap: env.CHUNK_OVERLAP,
          tenantId,
          userId,
        });

        if (chunks.length === 0) {
          throw new Error('Chunker produced 0 chunks.');
        }

        // Step 3: Generate Embeddings
        await job.updateProgress({
          stage: 'embedding',
          percent: 60,
          message: `Generating embeddings for ${chunks.length} chunks via ${llmProvider}...`,
        });

        const embeddingProvider = getEmbeddingProvider(llmProvider);
        const texts = chunks.map((c) => c.text);
        const vectors = await embeddingProvider.embedBatch(texts);

        for (let i = 0; i < chunks.length; i++) {
          chunks[i].vector = vectors[i];
        }

        // Step 4: Upsert to Vector Store
        await job.updateProgress({
          stage: 'indexing',
          percent: 85,
          message: `Storing ${chunks.length} vector embeddings into ${storeName}...`,
        });

        const vectorStore = getVectorStore(storeName);
        await vectorStore.upsertChunks(chunks);

        // Index in BM25 for hybrid search
        bm25Service.indexChunks(chunks);

        // Invalidate tenant cache
        await queryCache.invalidateTenant(tenantId);

        // Step 5: Clean up staged uploaded file
        try {
          await fs.unlink(filePath);
        } catch {}

        const processingTimeMs = Date.now() - startTime;
        const result: IngestionResult = {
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

        await job.updateProgress({
          stage: 'completed',
          percent: 100,
          message: `Successfully indexed ${chunks.length} chunks in ${processingTimeMs}ms.`,
          result,
        });

        console.log(`[Worker:Ingestion] Job ${job.id} completed successfully in ${processingTimeMs}ms`);
        return result;
      } catch (err: any) {
        console.error(`[Worker:Ingestion] Job ${job.id} failed:`, err);
        // Attempt to clean up file on error
        try {
          await fs.unlink(filePath);
        } catch {}
        throw err;
      }
    },
    {
      connection: redisOptions,
      concurrency: env.QUEUE_INGESTION_CONCURRENCY,
    }
  );

  worker.on('failed', (job, err) => {
    console.error(`[Worker:Ingestion] Job ${job?.id} failed with error: ${err.message}`);
  });

  return worker;
}
