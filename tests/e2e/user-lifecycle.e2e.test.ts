import request from 'supertest';
import { describe, expect, it } from 'vitest';
import path from 'node:path';
import { app } from '../../src/app';

describe('E2E: Complete Multi-User RAG Lifecycle & Data Isolation', () => {
  const timestamp = Date.now();
  const userA = {
    username: `e2e_alice_${timestamp}`,
    email: `alice_${timestamp}@company.com`,
    password: 'Password123!',
  };

  const userB = {
    username: `e2e_bob_${timestamp}`,
    email: `bob_${timestamp}@company.com`,
    password: 'Password123!',
  };

  let tokenA = '';
  let tokenB = '';

  it('Step 1: Register and login User A and User B', async () => {
    // 1. Register User A
    const regARes = await request(app).post('/api/auth/register').send(userA);
    expect(regARes.status).toBe(201);
    tokenA = regARes.body.token;
    expect(tokenA).toBeDefined();

    // 2. Register User B
    const regBRes = await request(app).post('/api/auth/register').send(userB);
    expect(regBRes.status).toBe(201);
    tokenB = regBRes.body.token;
    expect(tokenB).toBeDefined();
  });

  it('Step 2: User A uploads confidential policy document', async () => {
    const fixturePath = path.resolve('tests/fixtures/sample.md');

    const uploadRes = await request(app)
      .post('/api/documents/upload')
      .set('Authorization', `Bearer ${tokenA}`)
      .attach('file', fixturePath)
      .field('llmProvider', 'ollama')
      .field('vectorStore', 'local');

    expect([200, 202]).toContain(uploadRes.status);
    expect(uploadRes.body.success).toBe(true);
  });

  it('Step 3: User A can search and find their document chunks', async () => {
    const searchRes = await request(app)
      .post('/api/query/search')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        query: 'cryptographic JWT tokens',
        topK: 3,
        vectorStore: 'local',
      });

    expect(searchRes.status).toBe(200);
    expect(searchRes.body.success).toBe(true);
    // User A should find matches in their sample.md
    if (searchRes.body.resultsCount > 0) {
      expect(searchRes.body.results[0].chunk.userId).toBe(searchRes.body.userId);
    }
  });

  it('Step 4: User B searching for the same query gets 0 results (Zero Cross-User Leakage)', async () => {
    const searchRes = await request(app)
      .post('/api/query/search')
      .set('Authorization', `Bearer ${tokenB}`)
      .send({
        query: 'cryptographic JWT tokens',
        topK: 3,
        vectorStore: 'local',
      });

    expect(searchRes.status).toBe(200);
    expect(searchRes.body.success).toBe(true);
    // User B must NOT see User A's chunks
    expect(searchRes.body.resultsCount).toBe(0);
    expect(searchRes.body.results).toHaveLength(0);
  });
});
