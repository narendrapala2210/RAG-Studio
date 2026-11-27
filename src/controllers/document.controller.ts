import { Request, Response } from 'express';
import { ragService } from '../services/rag/rag.service.js';
import { getVectorStore } from '../services/vectorstore/index.js';

export async function uploadDocument(req: Request, res: Response) {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No file uploaded. Please send a file in multipart form-data with field name "file".' });
    }

    const llmProvider = req.body.llmProvider as string | undefined;
    const vectorStore = req.body.vectorStore as string | undefined;

    const result = await ragService.ingestFile(req.file.path, req.file.originalname, {
      llmProvider,
      vectorStore,
    });

    return res.status(200).json({
      success: true,
      message: `Document '${result.filename}' ingested and indexed successfully!`,
      data: result,
    });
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
