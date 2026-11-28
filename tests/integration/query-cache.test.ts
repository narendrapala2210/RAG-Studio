import { describe, expect, it } from 'vitest';
import { QueryCacheService } from '../../src/services/cache';

describe('Integration: QueryCacheService User Invalidation', () => {
  const cache = new QueryCacheService();

  it('should set, retrieve, and isolate cached query responses by user', async () => {
    const question = 'What is the retry policy?';
    const answerAlice = 'Retry policy is 3 attempts with exponential backoff.';
    const citationsAlice = [{ snippet: 'Retry 3x', documentId: 'doc1', score: 1 }];

    await cache.setCached('usr_alice_cache', 'ollama', 'local', question, {
      answer: answerAlice,
      citations: citationsAlice,
    });

    // Retrieve Alice cache
    const retrievedAlice = await cache.getCached('usr_alice_cache', 'ollama', 'local', question);
    expect(retrievedAlice).not.toBeNull();
    expect(retrievedAlice?.answer).toBe(answerAlice);

    // Bob asks identical question -> should be cache MISS (isolation)
    const retrievedBob = await cache.getCached('usr_bob_cache', 'ollama', 'local', question);
    expect(retrievedBob).toBeNull();
  });

  it('should invalidate cache when user documents are modified', async () => {
    const question = 'What are the SLAs?';
    await cache.setCached('usr_alice_cache', 'ollama', 'local', question, {
      answer: '99.9% uptime SLA',
      citations: [],
    });

    // Invalidate Alice cache
    await cache.invalidateUser('usr_alice_cache');

    const retrieved = await cache.getCached('usr_alice_cache', 'ollama', 'local', question);
    expect(retrieved).toBeNull();
  });
});
