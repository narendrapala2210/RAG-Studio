import type { ConnectionOptions } from 'bullmq';
import { Redis } from 'ioredis';
import net from 'node:net';
import { appConfig } from './app.config.js';

export const redisOptions: ConnectionOptions = {
  host: appConfig.redis.host,
  port: appConfig.redis.port,
  password: appConfig.redis.password,
  maxRetriesPerRequest: null,
  enableReadyCheck: false,
};

export function createRedisClient(): Redis {
  return new Redis(redisOptions as any);
}

// Shared client instance for general Redis commands
let sharedClient: Redis | null = null;

export function getSharedRedisClient(): Redis {
  if (!sharedClient) {
    sharedClient = createRedisClient();
    sharedClient.on('error', (err) => {
      // Prevent unhandled error event crashes when Redis disconnects
      console.warn(`[Redis] Connection warning: ${err.message}`);
    });
  }
  return sharedClient;
}

/**
 * Fast, non-blocking TCP socket check to verify whether Redis is accepting connections.
 */
export async function checkRedisHealth(): Promise<{ ok: boolean; message?: string }> {
  return new Promise((resolve) => {
    const socket = new net.Socket();
    socket.setTimeout(800);

    socket.on('connect', () => {
      socket.destroy();
      resolve({ ok: true, message: `Connected to Redis at ${appConfig.redis.host}:${appConfig.redis.port}` });
    });

    socket.on('timeout', () => {
      socket.destroy();
      resolve({
        ok: false,
        message: `Redis connection timed out at ${appConfig.redis.host}:${appConfig.redis.port}.`,
      });
    });

    socket.on('error', () => {
      socket.destroy();
      resolve({
        ok: false,
        message: `Redis not reachable at ${appConfig.redis.host}:${appConfig.redis.port}. (Run 'npm run redis:up')`,
      });
    });

    socket.connect(appConfig.redis.port, appConfig.redis.host);
  });
}
