import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { app } from '../../src/app';

describe('API Contract: Rate Limiting Protection', () => {
  it('should throttle rapid repeat requests exceeding threshold with HTTP 429', async () => {
    const endpoint = '/api/auth/login';
    let throttled = false;

    // Send rapid burst of 35 requests (limit is 30 per minute)
    for (let i = 0; i < 35; i++) {
      const res = await request(app)
        .post(endpoint)
        .send({ identifier: 'burst_user', password: 'password' });

      if (res.status === 429) {
        throttled = true;
        expect(res.body.error).toContain('Too many');
        break;
      }
    }

    expect(throttled).toBe(true);
  });
});
