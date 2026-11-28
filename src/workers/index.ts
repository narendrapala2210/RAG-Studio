import { createChatWorker } from './chat.worker.js';
import { createIngestionWorker } from './ingestion.worker.js';

export function startWorkers() {
  console.log('⚡ Starting BullMQ background workers...');
  const ingestionWorker = createIngestionWorker();
  const chatWorker = createChatWorker();

  console.log('✅ Background worker cluster active:');
  console.log('   - Ingestion Worker listening on queue: document-ingestion');
  console.log('   - Chat Worker listening on queue: chat-inference');

  const shutdown = async () => {
    console.log('\n🛑 Gracefully shutting down worker cluster...');
    await Promise.all([ingestionWorker.close(), chatWorker.close()]);
    console.log('Workers stopped.');
    process.exit(0);
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);

  return { ingestionWorker, chatWorker };
}

// If executed directly via CLI (e.g., npm run worker)
if (import.meta.url === `file:///${process.argv[1].replace(/\\/g, '/')}`) {
  startWorkers();
}
