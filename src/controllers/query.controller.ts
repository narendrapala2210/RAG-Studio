import { Request, Response } from 'express';
import { getProviderStatuses } from '../services/providers/index.js';
import { ragService } from '../services/rag/rag.service.js';
import { getVectorStoreStatuses } from '../services/vectorstore/index.js';

export async function searchChunks(req: Request, res: Response) {
  try {
    const { query, topK, llmProvider, vectorStore } = req.body;
    if (!query || typeof query !== 'string') {
      return res.status(400).json({ error: 'A search query string is required' });
    }

    const results = await ragService.retrieveRelevantChunks(query, {
      topK: topK ? Number(topK) : 4,
      llmProvider,
      vectorStore,
    });

    return res.status(200).json({
      success: true,
      query,
      resultsCount: results.length,
      results,
    });
  } catch (err: any) {
    console.error('Error in searchChunks:', err);
    return res.status(500).json({ error: err.message || 'Search failed' });
  }
}

export async function streamChat(req: Request, res: Response) {
  const { question, llmProvider, vectorStore, topK } = req.body;

  if (!question || typeof question !== 'string') {
    return res.status(400).json({ error: 'A question string is required' });
  }

  // Set SSE Headers
  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders?.();

  const sendEvent = (event: string, data: any) => {
    res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
  };

  sendEvent('init', {
    llmProvider: llmProvider || 'default',
    vectorStore: vectorStore || 'default',
    question,
    timestamp: new Date().toISOString(),
  });

  try {
    await ragService.streamAnswer(question, {
      llmProvider,
      vectorStore,
      topK: topK ? Number(topK) : 4,
      onCitations: (citations) => {
        sendEvent('citations', { citations });
      },
      onToken: (token) => {
        sendEvent('delta', { token });
      },
    });

    sendEvent('done', { completed: true });
    res.end();
  } catch (err: any) {
    console.error('Error in streamChat:', err);
    sendEvent('error', { message: err.message || 'Stream processing failed' });
    res.end();
  }
}

export async function getSystemStatus(req: Request, res: Response) {
  try {
    const [providers, vectorStores] = await Promise.all([
      getProviderStatuses(),
      getVectorStoreStatuses(),
    ]);

    return res.status(200).json({
      status: 'online',
      providers,
      vectorStores,
    });
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
}
