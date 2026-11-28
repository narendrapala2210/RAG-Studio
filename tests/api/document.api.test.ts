import request from 'supertest';
import { describe, expect, it } from 'vitest';
import path from 'node:path';
import { app } from '../../src/app';
import { createTestToken } from '../helpers/auth.helper';

describe('API Contract: Document & Query Endpoints', () => {
  const token = createTestToken('usr_doc_tester', 'doctester');

  it('should list documents for authenticated user on GET /api/documents', async () => {
    const res = await request(app)
      .get('/api/documents')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(Array.isArray(res.body.documents)).toBe(true);
    expect(res.body.userId).toBe('usr_doc_tester');
  });

  it('should reject upload when no file is attached (HTTP 400)', async () => {
    const res = await request(app)
      .post('/api/documents/upload')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(400);
    expect(res.body.error).toContain('No file uploaded');
  });

  it('should upload document multipart/form-data successfully', async () => {
    const sampleFilePath = path.resolve('tests/fixtures/sample.txt');

    const res = await request(app)
      .post('/api/documents/upload')
      .set('Authorization', `Bearer ${token}`)
      .attach('file', sampleFilePath)
      .field('llmProvider', 'ollama')
      .field('vectorStore', 'local');

    // Either 200 (direct ingestion) or 202 (queued ingestion) depending on Redis health
    expect([200, 202]).toContain(res.status);
    expect(res.body.success).toBe(true);
    const resolvedUserId = res.body.data?.userId || res.body.userId;
    expect(resolvedUserId).toBe('usr_doc_tester');
  });

  it('should reject query search without a query string', async () => {
    const res = await request(app)
      .post('/api/query/search')
      .set('Authorization', `Bearer ${token}`)
      .send({});

    expect(res.status).toBe(400);
    expect(res.body.error).toContain('query string is required');
  });
});
