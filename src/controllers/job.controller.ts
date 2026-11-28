import { Request, Response } from 'express';
import { getIngestionQueue } from '../queues/ingestion.queue.js';

export async function getJobStatus(req: Request, res: Response) {
  try {
    const jobId = Array.isArray(req.params.jobId) ? req.params.jobId[0] : req.params.jobId;

    if (!jobId) {
      return res.status(400).json({ error: 'A jobId parameter is required' });
    }

    const queue = getIngestionQueue();
    const job = await queue.getJob(jobId);

    if (!job) {
      return res.status(404).json({ error: `Job '${jobId}' not found.` });
    }

    const state = await job.getState(); // 'completed' | 'failed' | 'delayed' | 'active' | 'waiting' | 'paused'
    const progress = job.progress;
    const failedReason = job.failedReason;
    const returnvalue = job.returnvalue;

    return res.status(200).json({
      success: true,
      jobId: job.id,
      state,
      progress,
      failedReason: failedReason || null,
      result: returnvalue || null,
      timestamp: job.timestamp,
    });
  } catch (err: any) {
    console.error('Error in getJobStatus:', err);
    return res.status(500).json({ error: err.message || 'Failed to query job status' });
  }
}
