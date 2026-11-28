import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { connectMongo, checkMongoHealth, disconnectMongo } from '../infrastructure';
import { createChatWorker } from './chat.worker';
import { createIngestionWorker } from './ingestion.worker';

export async function startWorkers() {
  console.log('⚡ Starting BullMQ background workers...');

  // Ensure MongoDB connection is initialized for standalone workers
  try {
    await connectMongo();
    const mongoHealth = await checkMongoHealth();
    if (mongoHealth.ok) {
      console.log('🍃 MongoDB connected for worker cluster.');
    }
  } catch (err: any) {
    console.warn('⚠️  MongoDB connection warning in worker cluster:', err.message);
  }

  const ingestionWorker = createIngestionWorker();
  const chatWorker = createChatWorker();

  console.log('✅ Background worker cluster active:');
  console.log('   - Ingestion Worker listening on queue: document-ingestion');
  console.log('   - Chat Worker listening on queue: chat-inference');

  const shutdown = async () => {
    console.log('\n🛑 Gracefully shutting down worker cluster...');
    await Promise.all([ingestionWorker.close(), chatWorker.close()]);
    try {
      await disconnectMongo();
    } catch {}
    console.log('Workers stopped.');
    process.exit(0);
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);

  return { ingestionWorker, chatWorker };
}

// Detect if this file is executed directly (CLI, Docker command: ["node", "dist/workers.js"], npm run worker)
const isDirectExecution = (() => {
  if (!process.argv[1]) return false;
  try {
    const scriptPath = path.resolve(process.argv[1]);
    const currentPath = fileURLToPath(import.meta.url);
    if (scriptPath === currentPath) return true;
  } catch {}
  const normalizedArg = process.argv[1].replace(/\\/g, '/');
  return (
    normalizedArg.endsWith('workers.js') ||
    normalizedArg.endsWith('workers.ts') ||
    normalizedArg.includes('workers/index')
  );
})();

if (isDirectExecution) {
  startWorkers().catch((err) => {
    console.error('Fatal error starting workers:', err);
    process.exit(1);
  });
}
