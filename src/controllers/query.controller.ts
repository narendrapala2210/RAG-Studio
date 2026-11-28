import crypto from 'node:crypto';
import { Request, Response } from 'express';
import { appConfig, checkRedisHealth, createRedisClient } from '../config';
import { addChatJob, getChatStreamChannel } from '../queues';
import { queryCache } from '../services/cache';
import { getProviderStatuses } from '../services/providers';
import { ragService } from '../services/rag';
import { getVectorStoreStatuses } from '../services/vectorstore';
import { mongoConversationRepository } from '../infrastructure';

export async function searchChunks(req: Request, res: Response) {
  try {
    const { query, topK, llmProvider, vectorStore } = req.body;
    if (!query || typeof query !== 'string') {
      return res.status(400).json({ error: 'A search query string is required' });
    }

    const userContext = req.userContext || { userId: 'default_user' };

    const results = await ragService.retrieveRelevantChunks(query, {
      topK: topK ? Number(topK) : 4,
      llmProvider,
      vectorStore,
      userContext,
    });

    return res.status(200).json({
      success: true,
      userId: userContext.userId,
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
  const { question, llmProvider, vectorStore, topK, conversationId } = req.body;

  if (!question || typeof question !== 'string') {
    return res.status(400).json({ error: 'A question string is required' });
  }

  const userContext = req.userContext || { userId: 'default_user' };
  const targetLLM = llmProvider || appConfig.defaults.llmProvider || 'ollama';
  const targetStore = vectorStore || appConfig.defaults.vectorStore || 'qdrant';

  let activeConvId = conversationId;
  let history: { role: string; content: string }[] = [];

  if (activeConvId) {
    try {
      let conv = await mongoConversationRepository.getConversation(activeConvId, userContext.userId);
      if (!conv) {
        conv = await mongoConversationRepository.createConversation({
          userId: userContext.userId,
          title: question.slice(0, 50),
          llmProvider: targetLLM,
          vectorStore: targetStore,
        });
        activeConvId = conv.conversationId;
      }
      const prevMsgs = await mongoConversationRepository.getMessages(activeConvId, userContext.userId, 6);
      history = prevMsgs.map((m: any) => ({ role: m.role, content: m.content }));

      await mongoConversationRepository.addMessage({
        conversationId: activeConvId,
        userId: userContext.userId,
        role: 'user',
        content: question,
      });
    } catch (convErr) {
      console.warn('[Conversation History Error]:', convErr);
    }
  }

  // Set SSE Headers
  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders?.();

  const sendEvent = (event: string, data: any) => {
    res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
  };

  // 1. Fast Cache Check (<50ms latency) - only when not a conversational multi-turn
  if (history.length === 0) {
    const startTime = Date.now();
    try {
      const cached = await queryCache.getCached(userContext.userId, targetLLM, targetStore, question);
      if (cached) {
        const latencyMs = Date.now() - startTime;
        sendEvent('init', {
          cached: true,
          latencyMs,
          userId: userContext.userId,
          conversationId: activeConvId,
          question,
          timestamp: new Date().toISOString(),
        });
        sendEvent('cache_hit', { latencyMs, userId: userContext.userId });
        sendEvent('citations', { citations: cached.citations });
        sendEvent('delta', { token: cached.answer });
        sendEvent('done', { completed: true, cached: true, conversationId: activeConvId });
        res.end();
        return;
      }
    } catch (err) {
      console.warn('[Cache Check Error]:', err);
    }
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
      conversationId: activeConvId,
      queued: true,
      userId: userContext.userId,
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
        conversationId: activeConvId,
        question,
        llmProvider: targetLLM,
        vectorStore: targetStore,
        topK: topK ? Number(topK) : 4,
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
      conversationId: activeConvId,
      userId: userContext.userId,
      llmProvider: targetLLM,
      vectorStore: targetStore,
      question,
      timestamp: new Date().toISOString(),
    });

    let assistantText = '';
    let finalCitations: any[] = [];

    try {
      await ragService.streamAnswer(question, {
        llmProvider: targetLLM,
        vectorStore: targetStore,
        topK: topK ? Number(topK) : 4,
        userContext,
        history,
        onCitations: (citations) => {
          finalCitations = citations;
          sendEvent('citations', { citations });
        },
        onToken: (token) => {
          assistantText += token;
          sendEvent('delta', { token });
        },
      });

      if (activeConvId && assistantText) {
        try {
          await mongoConversationRepository.addMessage({
            conversationId: activeConvId,
            userId: userContext.userId,
            role: 'assistant',
            content: assistantText,
            citations: finalCitations,
          });
        } catch (msgErr) {
          console.warn('[Conversation Save Error]:', msgErr);
        }
      }

      sendEvent('done', { completed: true, conversationId: activeConvId });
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
