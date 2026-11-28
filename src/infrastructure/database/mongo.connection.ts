import mongoose from 'mongoose';
import { appConfig } from '../../config';
import { logger } from '../../core';

let isConnecting = false;

export async function connectMongo(): Promise<typeof mongoose | null> {
  if (mongoose.connection.readyState === 1) {
    return mongoose;
  }
  if (isConnecting) {
    return null;
  }

  isConnecting = true;
  try {
    const conn = await mongoose.connect(appConfig.mongodb.uri, {
      serverSelectionTimeoutMS: 3000,
      connectTimeoutMS: 3000,
    });
    logger.info(`[MongoDB] Connected successfully to ${appConfig.mongodb.uri}`);
    return conn;
  } catch (err: any) {
    logger.warn(`[MongoDB] Connection failed: ${err.message}. Operating with repository resilience.`);
    return null;
  } finally {
    isConnecting = false;
  }
}

export async function disconnectMongo(): Promise<void> {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
    logger.info('[MongoDB] Disconnected cleanly.');
  }
}

export async function checkMongoHealth(): Promise<{ ok: boolean; message?: string }> {
  try {
    const state = mongoose.connection.readyState;
    if (state === 1) {
      return { ok: true, message: `Connected to MongoDB at ${appConfig.mongodb.uri}` };
    }
    // Try pinging if connected
    if (mongoose.connection.db) {
      await mongoose.connection.db.admin().ping();
      return { ok: true, message: `Connected to MongoDB at ${appConfig.mongodb.uri}` };
    }
    return { ok: false, message: `MongoDB disconnected (state: ${state}). (Run 'npm run mongo:up')` };
  } catch (err: any) {
    return { ok: false, message: `MongoDB health check failed: ${err.message}` };
  }
}
