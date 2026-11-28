import crypto from 'node:crypto';
import { Request, Response } from 'express';
import { checkRedisHealth } from '../config/redis.js';
import { addIngestionJob } from '../queues/ingestion.queue.js';
import { ragService } from '../services/rag/rag.service.js';
import { getVectorStore } from '../services/vectorstore/index.js';

export async function uploadDocument(req: Request, res: Response) {
  try {
    if (!req.file) {
      return res.status(400).json({
        error: 'No file uploaded. Please send a file in multipart form-data with field name "file".',
      });
    }

    const llmProvider = (req.body.llmProvider as string) || 'ollama';
    const vectorStore = (req.body.vectorStore as string) || 'local';

    // Check if Redis is accessible for queueing
    const redisHealth = await checkRedisHealth();

    if (redisHealth.ok) {
      // Production Queue Path: Asynchronous Processing via BullMQ Worker
      const jobId = `job_${crypto.randomUUID().slice(0, 8)}`;
      await addIngestionJob({
        jobId,
        filePath: req.file.path,
        originalFilename: req.file.originalname,
        llmProvider,
        vectorStore,
      });

      return res.status(202).json({
        success: true,
        queued: true,
        jobId,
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
    const store = getVectorStore(vectorStoreType);
    const documents = await store.listDocuments();
    return res.status(200).json({
      success: true,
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
    const store = getVectorStore(vectorStoreType);

    await store.deleteDocument(documentId);
    return res.status(200).json({
      success: true,
      message: `Document '${documentId}' deleted from vector store ${store.name}`,
    });
  } catch (err: any) {
    console.error('Error in deleteDocument:', err);
    return res.status(500).json({ error: err.message || 'Failed to delete document' });
  }
}
