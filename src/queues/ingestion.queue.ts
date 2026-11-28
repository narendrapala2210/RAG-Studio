import { Queue } from 'bullmq';
import { redisOptions } from '../config/redis.js';
import { JOBS, QUEUES } from './queue.constants.js';

export interface IngestionJobData {
  jobId: string;
  filePath: string;
  originalFilename: string;
  llmProvider: string;
  vectorStore: string;
  tenantId?: string;
  userId?: string;
  submittedAt: string;
}

let ingestionQueue: Queue | null = null;

export function getIngestionQueue(): Queue {
  if (!ingestionQueue) {
    ingestionQueue = new Queue(QUEUES.INGESTION, {
      connection: redisOptions,
      defaultJobOptions: {
        attempts: 3,
        backoff: {
          type: 'exponential',
          delay: 2000,
        },
        removeOnComplete: {
          age: 3600, // keep completed jobs for 1 hour
          count: 500,
        },
        removeOnFail: {
          age: 86400, // keep failed jobs for 24 hours
        },
      },
    });
  }
  return ingestionQueue;
}

export async function addIngestionJob(data: Omit<IngestionJobData, 'submittedAt'>) {
  const queue = getIngestionQueue();
  const job = await queue.add(
    JOBS.INGEST_DOCUMENT,
    {
      ...data,
      submittedAt: new Date().toISOString(),
    },
    { jobId: data.jobId }
  );
  return job;
}
