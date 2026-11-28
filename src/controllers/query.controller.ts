import crypto from 'node:crypto';
import { Request, Response } from 'express';
import { checkRedisHealth, createRedisClient } from '../config/redis.js';
import { addChatJob } from '../queues/chat.queue.js';
import { getChatStreamChannel } from '../queues/queue.constants.js';
import { queryCache } from '../services/cache/query.cache.js';
import { getProviderStatuses } from '../services/providers/index.js';
import { ragService } from '../services/rag/rag.service.js';
import { getVectorStoreStatuses } from '../services/vectorstore/index.js';

export async function searchChunks(req: Request, res: Response) {
  try {
    const { query, topK, llmProvider, vectorStore } = req.body;
    if (!query || typeof query !== 'string') {
      return res.status(400).json({ error: 'A search query string is required' });
    }

    const userContext = req.userContext || { tenantId: 'default_tenant', userId: 'default_user' };

    const results = await ragService.retrieveRelevantChunks(query, {
      topK: topK ? Number(topK) : 4,
      llmProvider,
      vectorStore,
      userContext,
    });

    return res.status(200).json({
      success: true,
      tenantId: userContext.tenantId,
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

  const userContext = req.userContext || { tenantId: 'default_tenant', userId: 'default_user' };
  const targetLLM = llmProvider || 'ollama';
  const targetStore = vectorStore || 'local';

  // Set SSE Headers
  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders?.();

  const sendEvent = (event: string, data: any) => {
    res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
  };

  // 1. Fast Cache Check (<50ms latency)
  const startTime = Date.now();
  try {
    const cached = await queryCache.getCached(userContext.tenantId, targetLLM, targetStore, question);
    if (cached) {
      const latencyMs = Date.now() - startTime;
      sendEvent('init', {
        cached: true,
        latencyMs,
        tenantId: userContext.tenantId,
        question,
        timestamp: new Date().toISOString(),
      });
      sendEvent('cache_hit', { latencyMs, tenantId: userContext.tenantId });
      sendEvent('citations', { citations: cached.citations });
      sendEvent('delta', { token: cached.answer });
      sendEvent('done', { completed: true, cached: true });
      res.end();
      return;
    }
  } catch (err) {
    console.warn('[Cache Check Error]:', err);
  }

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
      tenantId: userContext.tenantId,
      llmProvider: targetLLM,
      vectorStore: targetStore,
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
        llmProvider: targetLLM,
        vectorStore: targetStore,
        topK: topK ? Number(topK) : 4,
        tenantId: userContext.tenantId,
        userId: userContext.userId,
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
      tenantId: userContext.tenantId,
      llmProvider: targetLLM,
      vectorStore: targetStore,
      question,
      timestamp: new Date().toISOString(),
    });

    try {
      await ragService.streamAnswer(question, {
        llmProvider: targetLLM,
        vectorStore: targetStore,
        topK: topK ? Number(topK) : 4,
        userContext,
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

    res.status(200).json({
      timestamp: new Date().toISOString(),
      queueSystem: {
        active: redisStatus.ok,
        provider: 'BullMQ + Redis 7',
        message: redisStatus.message,
      },
      providers,
      vectorStores,
    });
  } catch (err: any) {
    console.error('Error getting system status:', err);
    res.status(500).json({ error: 'Failed to retrieve system status' });
  }
}
