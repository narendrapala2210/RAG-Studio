import crypto from 'node:crypto';
import { Request, Response } from 'express';
import { appConfig, checkRedisHealth } from '../config';
import { mongoDocumentRepository } from '../infrastructure';
import { addIngestionJob } from '../queues';
import { queryCache } from '../services/cache';
import { ragService } from '../services/rag';
import { bm25Service } from '../services/search';
import { getVectorStore } from '../services/vectorstore';

export async function uploadDocument(req: Request, res: Response) {
  try {
    if (!req.file) {
      return res.status(400).json({
        error: 'No file uploaded. Please send a file in multipart form-data with field name "file".',
      });
    }

    const llmProvider = (req.body.llmProvider as string) || appConfig.defaults.llmProvider;
    const vectorStore = (req.body.vectorStore as string) || appConfig.defaults.vectorStore || 'qdrant';
    const userContext = req.userContext || { userId: 'default_user' };

    // Check if Redis is accessible for queueing
    const redisHealth = await checkRedisHealth();

    if (redisHealth.ok) {
      // Production Queue Path: Asynchronous Processing via BullMQ Worker
      const jobId = `job_${crypto.randomUUID().slice(0, 8)}`;

      // Record document in MongoDB
      await mongoDocumentRepository.create({
        documentId: jobId,
        userId: userContext.userId,
        filename: req.file.originalname,
        fileSize: req.file.size,
        mimeType: req.file.mimetype,
        storageKey: req.file.path,
        status: 'pending',
        embeddingProvider: llmProvider,
        vectorStore,
      });

      await addIngestionJob({
        jobId,
        filePath: req.file.path,
        originalFilename: req.file.originalname,
        llmProvider,
        vectorStore,
        userId: userContext.userId,
      });

      return res.status(202).json({
        success: true,
        queued: true,
        jobId,
        userId: userContext.userId,
        filename: req.file.originalname,
        message: 'File upload accepted. Ingestion processing in background queue.',
        statusUrl: `/api/jobs/${jobId}`,
      });
    } else {
      // Fallback Path: Direct Ingestion if Redis is not started
      console.log(`[Upload] Redis is offline (${redisHealth.message}). Running direct synchronous ingestion fallback.`);
      const result = await ragService.ingestFile(req.file.path, req.file.originalname, {
        llmProvider,
        vectorStore,
        userContext,
      });

      // Record document in MongoDB
      await mongoDocumentRepository.create({
        documentId: result.documentId,
        userId: result.userId,
        filename: result.filename,
        fileSize: req.file.size,
        mimeType: req.file.mimetype,
        storageKey: req.file.path,
        charCount: result.charCount,
        chunksCount: result.chunksCount,
        status: 'indexed',
        embeddingProvider: result.embeddingProvider,
        vectorStore: result.vectorStore,
        processingTimeMs: result.processingTimeMs,
      });

      return res.status(200).json({
        success: true,
        queued: false,
        message: `Document '${result.filename}' ingested and indexed successfully!`,
        data: result,
      });
    }
  } catch (err: any) {
    console.error('Error in uploadDocument:', err);
    return res.status(500).json({ error: err.message || 'Failed to process and index document' });
  }
}

export async function listDocuments(req: Request, res: Response) {
  try {
    const vectorStoreType = req.query.vectorStore as string | undefined;
    const userId = req.userContext?.userId || (req.query.userId as string) || 'default_user';
    const store = getVectorStore(vectorStoreType);

    // Retrieve documents from MongoDB first with fallback to vector store
    const mongoDocs = await mongoDocumentRepository.listByUser(userId);
    let documents: any[];
    if (mongoDocs && mongoDocs.length > 0) {
      documents = mongoDocs.map((doc: any) => ({
        documentId: doc.documentId,
        filename: doc.filename,
        userId: doc.userId,
        chunkCount: doc.chunksCount || 0,
        totalChars: doc.charCount || 0,
        status: doc.status,
        createdAt: doc.createdAt,
      }));
    } else {
      documents = await store.listDocuments({ userId });
    }

    return res.status(200).json({
      success: true,
      userId,
      vectorStore: store.name,
      documents,
    });
  } catch (err: any) {
    console.error('Error in listDocuments:', err);
    return res.status(500).json({ error: err.message || 'Failed to list documents' });
  }
}

export async function deleteDocument(req: Request, res: Response) {
  try {
    const documentId = Array.isArray(req.params.documentId)
      ? req.params.documentId[0]
      : req.params.documentId;
    const vectorStoreType = req.query.vectorStore as string | undefined;
    const userId = req.userContext?.userId || (req.query.userId as string) || 'default_user';
    const store = getVectorStore(vectorStoreType);

    await store.deleteDocument(documentId, { userId });
    await mongoDocumentRepository.delete(documentId, userId);
    bm25Service.removeDocument(documentId, userId);
    await queryCache.invalidateUser(userId);

    return res.status(200).json({
      success: true,
      userId,
      message: `Document '${documentId}' deleted from vector store ${store.name}`,
    });
  } catch (err: any) {
    console.error('Error in deleteDocument:', err);
    return res.status(500).json({ error: err.message || 'Failed to delete document' });
  }
}
