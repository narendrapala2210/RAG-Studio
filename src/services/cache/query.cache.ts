import crypto from 'node:crypto';
import { checkRedisHealth, createRedisClient } from '../../config/redis.js';

export interface CachedResponse {
  answer: string;
  citations: any[];
  tenantId: string;
  cachedAt: string;
}

export class QueryCacheService {
  private defaultTTL = 3600; // 1 hour TTL
  private memoryFallback = new Map<string, { data: CachedResponse; expiresAt: number }>();

  private computeHash(tenantId: string, llmProvider: string, vectorStore: string, question: string): string {
    const normalized = question.toLowerCase().trim().replace(/\s+/g, ' ');
    const hash = crypto.createHash('sha256').update(`${tenantId}:${llmProvider}:${vectorStore}:${normalized}`).digest('hex');
    return `cache:rag:${tenantId}:${hash.slice(0, 32)}`;
  }

  async getCached(
    tenantId: string,
    llmProvider: string,
    vectorStore: string,
    question: string
  ): Promise<CachedResponse | null> {
    const key = this.computeHash(tenantId, llmProvider, vectorStore, question);

    try {
      const redisHealth = await checkRedisHealth();
      if (redisHealth.ok) {
        const redis = createRedisClient();
        try {
          const raw = await redis.get(key);
          if (raw) {
            return JSON.parse(raw);
          }
        } finally {
          redis.disconnect();
        }
      }
    } catch (err) {
      console.warn('[Cache] Redis get failed, checking memory fallback:', err);
    }

    // Memory fallback
    const mem = this.memoryFallback.get(key);
    if (mem && mem.expiresAt > Date.now()) {
      return mem.data;
    }
    return null;
  }

  async setCached(
    tenantId: string,
    llmProvider: string,
    vectorStore: string,
    question: string,
    data: { answer: string; citations: any[] },
    ttlSeconds?: number
  ): Promise<void> {
    const key = this.computeHash(tenantId, llmProvider, vectorStore, question);
    const ttl = ttlSeconds || this.defaultTTL;
    const payload: CachedResponse = {
      ...data,
      tenantId,
      cachedAt: new Date().toISOString(),
    };

    try {
      const redisHealth = await checkRedisHealth();
      if (redisHealth.ok) {
        const redis = createRedisClient();
        try {
          await redis.set(key, JSON.stringify(payload), 'EX', ttl);
        } finally {
          redis.disconnect();
        }
      }
    } catch (err) {
      console.warn('[Cache] Redis set failed, saving to memory fallback:', err);
    }

    // Memory fallback
    this.memoryFallback.set(key, {
      data: payload,
      expiresAt: Date.now() + ttl * 1000,
    });
  }

  async invalidateTenant(tenantId: string): Promise<number> {
    let deletedCount = 0;
    try {
      const redisHealth = await checkRedisHealth();
      if (redisHealth.ok) {
        const redis = createRedisClient();
        try {
          const pattern = `cache:rag:${tenantId}:*`;
          const keys = await redis.keys(pattern);
          if (keys.length > 0) {
            deletedCount = await redis.del(...keys);
          }
        } finally {
          redis.disconnect();
        }
      }
    } catch (err) {
      console.warn('[Cache] Redis invalidation error:', err);
    }

    // Clear memory cache keys matching tenant
    const prefix = `cache:rag:${tenantId}:`;
    for (const k of this.memoryFallback.keys()) {
      if (k.startsWith(prefix)) {
        this.memoryFallback.delete(k);
        deletedCount++;
      }
    }

    return deletedCount;
  }
}

export const queryCache = new QueryCacheService();
