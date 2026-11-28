import { Job, Worker } from 'bullmq';
import { appConfig, createRedisClient, redisOptions } from '../config';
import { ChatJobData } from '../queues/chat.queue';
import { getChatStreamChannel, QUEUES } from '../queues';
import { ragService } from '../services/rag';
import { mongoConversationRepository } from '../infrastructure';

export function createChatWorker(): Worker<ChatJobData> {
  const publisher = createRedisClient();

  const worker = new Worker<ChatJobData>(
    QUEUES.CHAT,
    async (job: Job<ChatJobData>) => {
      const {
        sessionId,
        conversationId,
        question,
        llmProvider,
        vectorStore,
        topK,
        userId = 'default_user',
      } = job.data;
      const channel = getChatStreamChannel(sessionId);

      console.log(
        `[Worker:Chat] Processing chat inference for session ${sessionId} [user: ${userId}] (question: "${question.slice(0, 40)}...")`
      );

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
          conversationId,
          userId,
          llmProvider,
          vectorStore,
          question,
          queuedAt: job.data.submittedAt,
          startedAt: new Date().toISOString(),
        });

        // Retrieve conversation history if conversationId provided
        let history: { role: string; content: string }[] = [];
        if (conversationId) {
          try {
            const prevMsgs = await mongoConversationRepository.getMessages(conversationId, userId, 6);
            history = prevMsgs.map((m: any) => ({ role: m.role, content: m.content }));
          } catch (e) {
            console.warn(`[Worker:Chat] Could not load conversation history:`, e);
          }
        }

        let assistantText = '';
        let finalCitations: any[] = [];

        // Run RAG generation with streaming callbacks pushed directly to Redis Pub/Sub
        await ragService.streamAnswer(question, {
          llmProvider,
          vectorStore,
          topK,
          userContext: { userId },
          history,
          onCitations: async (citations) => {
            finalCitations = citations;
            await publishEvent('citations', { citations });
          },
          onToken: async (token) => {
            assistantText += token;
            await publishEvent('delta', { token });
          },
        });

        // Persist assistant response to conversation
        if (conversationId && assistantText) {
          try {
            await mongoConversationRepository.addMessage({
              conversationId,
              userId,
              role: 'assistant',
              content: assistantText,
              citations: finalCitations,
            });
          } catch (e) {
            console.warn(`[Worker:Chat] Failed to persist assistant message:`, e);
          }
        }

        await publishEvent('done', { completed: true, conversationId });
        console.log(`[Worker:Chat] Completed chat inference for session ${sessionId}`);
      } catch (err: any) {
        console.error(`[Worker:Chat] Error processing chat job for session ${sessionId}:`, err);
        await publishEvent('error', { message: err.message || 'Inference processing failed' });
        throw err;
      }
    },
    {
      connection: redisOptions,
      concurrency: appConfig.queues.chatConcurrency,
    }
  );

  worker.on('failed', (job, err) => {
    console.error(`[Worker:Chat] Job ${job?.id} failed with error: ${err.message}`);
  });

  return worker;
}
