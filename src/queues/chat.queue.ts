import { Queue } from 'bullmq';
import { redisOptions } from '../config/redis.js';
import { JOBS, QUEUES } from './queue.constants.js';

export interface ChatJobData {
  sessionId: string;
  question: string;
  llmProvider: string;
  vectorStore: string;
  topK: number;
  tenantId?: string;
  userId?: string;
  submittedAt: string;
}

let chatQueue: Queue | null = null;

export function getChatQueue(): Queue {
  if (!chatQueue) {
    chatQueue = new Queue(QUEUES.CHAT, {
      connection: redisOptions,
      defaultJobOptions: {
        attempts: 2,
        backoff: {
          type: 'fixed',
          delay: 1000,
        },
        removeOnComplete: {
          age: 1800, // keep for 30 min
          count: 1000,
        },
        removeOnFail: {
          age: 86400,
        },
      },
    });
  }
  return chatQueue;
}

export async function addChatJob(data: Omit<ChatJobData, 'submittedAt'>) {
  const queue = getChatQueue();
  const job = await queue.add(
    JOBS.PROCESS_CHAT,
    {
      ...data,
      submittedAt: new Date().toISOString(),
    },
    { jobId: data.sessionId }
  );
  return job;
}
