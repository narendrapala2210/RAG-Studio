import crypto from 'node:crypto';
import { Request, Response } from 'express';
import { checkRedisHealth, createRedisClient } from '../config/redis.js';
import { addChatJob } from '../queues/chat.queue.js';
import { getChatStreamChannel } from '../queues/queue.constants.js';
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

  const redisHealth = await checkRedisHealth();

  if (redisHealth.ok) {
    // Queued Asynchronous Flow: Redis Pub/Sub + BullMQ Worker
    const sessionId = `chat_${crypto.randomUUID().slice(0, 8)}`;
    const channel = getChatStreamChannel(sessionId);
    const subscriber = createRedisClient();

    let isClosed = false;

    const cleanup = async () => {
      if (isClosed) return;
      isClosed = true;
      try {
        await subscriber.unsubscribe(channel);
        subscriber.disconnect();
      } catch {}
    };

    req.on('close', cleanup);

    sendEvent('init', {
      sessionId,
      queued: true,
      llmProvider: llmProvider || 'default',
      vectorStore: vectorStore || 'default',
      question,
      timestamp: new Date().toISOString(),
    });

    await subscriber.subscribe(channel);

    subscriber.on('message', (ch, message) => {
      if (ch === channel) {
        try {
          const parsed = JSON.parse(message);
          sendEvent(parsed.event, parsed.data);

          if (parsed.event === 'done' || parsed.event === 'error') {
            cleanup();
            res.end();
          }
        } catch (e) {
          console.error('[SSE Gateway] Failed to parse message:', e);
        }
      }
    });

    // Enqueue chat inference job to BullMQ
    try {
      await addChatJob({
        sessionId,
        question,
        llmProvider: llmProvider || 'ollama',
        vectorStore: vectorStore || 'local',
        topK: topK ? Number(topK) : 4,
      });
    } catch (err: any) {
      console.error('[SSE Gateway] Error enqueuing chat job:', err);
      sendEvent('error', { message: 'Failed to queue inference job.' });
      cleanup();
      res.end();
    }
  } else {
    // Direct Fallback Path if Redis is offline
    sendEvent('init', {
      queued: false,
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
      console.error('Error in direct streamChat fallback:', err);
      sendEvent('error', { message: err.message || 'Stream processing failed' });
      res.end();
    }
  }
}

export async function getSystemStatus(req: Request, res: Response) {
  try {
    const [providers, vectorStores, redisStatus] = await Promise.all([
      getProviderStatuses(),
      getVectorStoreStatuses(),
      checkRedisHealth(),
    ]);

    return res.status(200).json({
      status: 'online',
      queueSystem: {
        redis: redisStatus,
        active: redisStatus.ok,
      },
      providers,
      vectorStores,
    });
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
}
