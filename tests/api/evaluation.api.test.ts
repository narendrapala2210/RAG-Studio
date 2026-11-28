import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { app } from '../../src/app';
import { createTestToken } from '../helpers/auth.helper';

describe('API Contract: RAG Evaluation Endpoints', () => {
  const token = createTestToken('usr_eval_tester', 'evaltester');

  it('should evaluate an ad-hoc query on POST /api/eval/query', async () => {
    const res = await request(app)
      .post('/api/eval/query')
      .set('Authorization', `Bearer ${token}`)
      .send({
        question: 'What architecture does the platform use?',
        groundTruth: 'The platform adopts Clean Architecture with distinct layers.',
        referenceContext: ['Production Clean Architecture with Domain, Application, and Infrastructure layers.'],
        vectorStore: 'local',
      });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.result).toBeDefined();
    expect(res.body.result.faithfulnessScore).toBeGreaterThanOrEqual(0);
    expect(res.body.result.contextRecallScore).toBeGreaterThanOrEqual(0);
    expect(res.body.result.answerRelevanceScore).toBeGreaterThanOrEqual(0);
    expect(res.body.result.overallScore).toBeGreaterThanOrEqual(0);
    expect(typeof res.body.result.pass).toBe('boolean');
  });

  it('should reject evaluation when question is missing (HTTP 400)', async () => {
    const res = await request(app)
      .post('/api/eval/query')
      .set('Authorization', `Bearer ${token}`)
      .send({});

    expect(res.status).toBe(400);
    expect(res.body.error).toContain('question string is required');
  });

  it('should execute benchmark suite on POST /api/eval/benchmark', async () => {
    const customDataset = [
      {
        id: 'bench_01',
        question: 'How are passwords hashed?',
        groundTruth: 'Passwords are encrypted using scrypt.',
        referenceContext: ['High-entropy scrypt password hashing with 16-byte random salt.'],
      },
    ];

    const res = await request(app)
      .post('/api/eval/benchmark')
      .set('Authorization', `Bearer ${token}`)
      .send({
        dataset: customDataset,
        vectorStore: 'local',
      });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.report).toBeDefined();
    expect(res.body.report.totalSamples).toBe(1);
    expect(res.body.report.passRate).toBeGreaterThanOrEqual(0);
    expect(res.body.report.results).toHaveLength(1);
  });
});
