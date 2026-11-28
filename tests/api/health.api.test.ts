import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { app } from '../../src/app';

describe('API Contract: GET /health', () => {
  it('should return 200 with ok status, uptime, and environment', async () => {
    const res = await request(app).get('/health');

    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
    expect(typeof res.body.uptime).toBe('number');
    expect(res.body.timestamp).toBeDefined();
    expect(res.body.environment).toBeDefined();
  });

  it('should return 404 for unknown API endpoints', async () => {
    const res = await request(app).get('/api/unknown-endpoint-404');
    expect(res.status).toBe(404);
    expect(res.body.error).toContain('Route not found');
  });
});
