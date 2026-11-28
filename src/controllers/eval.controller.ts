import { Request, Response } from 'express';
import { evaluationService } from '../services/evaluation';

export async function runBenchmarkHandler(req: Request, res: Response) {
  try {
    const userContext = req.userContext || { userId: 'default_user' };
    const { dataset, llmProvider, vectorStore, passThreshold } = req.body;

    const report = await evaluationService.runBenchmark(dataset, {
      llmProvider,
      vectorStore,
      userContext,
      passThreshold: passThreshold ? Number(passThreshold) : undefined,
    });

    return res.status(200).json({
      success: true,
      report,
    });
  } catch (err: any) {
    console.error('Error in runBenchmarkHandler:', err);
    return res.status(500).json({ error: err.message || 'Benchmark execution failed' });
  }
}

export async function evaluateQueryHandler(req: Request, res: Response) {
  try {
    const userContext = req.userContext || { userId: 'default_user' };
    const { question, groundTruth, referenceContext, llmProvider, vectorStore } = req.body;

    if (!question || typeof question !== 'string') {
      return res.status(400).json({ error: 'A question string is required for evaluation' });
    }

    const sample = {
      id: `eval_${Date.now()}`,
      question,
      groundTruth: groundTruth || question,
      referenceContext,
    };

    const result = await evaluationService.evaluateSample(sample, {
      llmProvider,
      vectorStore,
      userContext,
    });

    return res.status(200).json({
      success: true,
      result,
    });
  } catch (err: any) {
    console.error('Error in evaluateQueryHandler:', err);
    return res.status(500).json({ error: err.message || 'Evaluation failed' });
  }
}
