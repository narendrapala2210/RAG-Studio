import { Job, Worker } from 'bullmq';
import { env } from '../config/env.js';
import { createRedisClient, redisOptions } from '../config/redis.js';
import { ChatJobData } from '../queues/chat.queue.js';
import { getChatStreamChannel, QUEUES } from '../queues/queue.constants.js';
import { ragService } from '../services/rag/rag.service.js';

export function createChatWorker(): Worker<ChatJobData> {
  const publisher = createRedisClient();

  const worker = new Worker<ChatJobData>(
    QUEUES.CHAT,
    async (job: Job<ChatJobData>) => {
      const { sessionId, question, llmProvider, vectorStore, topK, tenantId = 'default_tenant', userId = 'default_user' } = job.data;
      const channel = getChatStreamChannel(sessionId);

      console.log(`[Worker:Chat] Processing chat inference for session ${sessionId} [tenant: ${tenantId}] (question: "${question.slice(0, 40)}...")`);

      const publishEvent = async (event: string, data: any) => {
        try {
          await publisher.publish(channel, JSON.stringify({ event, data }));
        } catch (err: any) {
          console.error(`[Worker:Chat] Failed to publish event ${event} to channel ${channel}:`, err);
        }
      };

      try {
        await publishEvent('init', {
          sessionId,
          tenantId,
          userId,
          llmProvider,
          vectorStore,
          question,
          queuedAt: job.data.submittedAt,
          startedAt: new Date().toISOString(),
        });

        // Run RAG generation with streaming callbacks pushed directly to Redis Pub/Sub
        await ragService.streamAnswer(question, {
          llmProvider,
          vectorStore,
          topK,
          userContext: { tenantId, userId },
          onCitations: async (citations) => {
            await publishEvent('citations', { citations });
          },
          onToken: async (token) => {
            await publishEvent('delta', { token });
          },
        });

        await publishEvent('done', { completed: true });
        console.log(`[Worker:Chat] Completed chat inference for session ${sessionId}`);
      } catch (err: any) {
        console.error(`[Worker:Chat] Error processing chat job for session ${sessionId}:`, err);
        await publishEvent('error', { message: err.message || 'Inference processing failed' });
        throw err;
      }
    },
    {
      connection: redisOptions,
      concurrency: env.QUEUE_CHAT_CONCURRENCY,
    }
  );

  worker.on('failed', (job, err) => {
    console.error(`[Worker:Chat] Job ${job?.id} failed with error: ${err.message}`);
  });

  return worker;
}
