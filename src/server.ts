import http from 'node:http';
import { app } from './app.js';
import { appConfig, checkRedisHealth } from './config/index.js';
import { createBullBoardDashboard } from './dashboard/index.js';
import { startWorkers } from './workers/index.js';

let server: http.Server | null = null;
let isShuttingDown = false;

/**
 * Boots the HTTP server and initializes infrastructure services (Redis, BullMQ, Bull-Board)
 */
export async function startServer(): Promise<http.Server> {
  const PORT = appConfig.server.port || 3000;

  // 1. Check Redis infrastructure health for BullMQ queues
  const redisHealth = await checkRedisHealth();
  let workerCluster: ReturnType<typeof startWorkers> | null = null;

  if (redisHealth.ok) {
    try {
      const bullBoardRouter = createBullBoardDashboard();
      app.use('/admin/queues', bullBoardRouter);
      console.log(` 📊 BullMQ Queue Dashboard: http://localhost:${PORT}/admin/queues`);
    } catch (err: any) {
      console.warn('[Bull-Board] Failed to mount dashboard:', err.message);
    }
    workerCluster = startWorkers();
  } else {
    console.log(` ℹ️  Redis is offline. Operating in direct synchronous fallback.`);
    console.log(`    (To start Redis & BullMQ queues: npm run redis:up)`);
  }

  // 2. Start HTTP server
  server = http.createServer(app);

  server.listen(PORT, () => {
    console.log(`=======================================================`);
    console.log(` 🚀 Scalable RAG Server running on http://localhost:${PORT}`);
    console.log(` 📚 Default LLM: ${appConfig.defaults.llmProvider}`);
    console.log(` 🗄️  Default Vector Store: ${appConfig.defaults.vectorStore}`);
    console.log(` 🌐 Environment: ${appConfig.server.nodeEnv}`);
    console.log(` 💡 Interactive UI: http://localhost:${PORT}`);
    console.log(`=======================================================`);
  });

  // 3. Graceful shutdown handler
  const shutdown = async (signal: string) => {
    if (isShuttingDown) return;
    isShuttingDown = true;
    console.log(`\n🛑 Received ${signal}. Starting graceful shutdown...`);

    // Force exit timeout if shutdown hangs
    const forceExitTimer = setTimeout(() => {
      console.error('⚠️  Graceful shutdown timed out. Forcing process exit.');
      process.exit(1);
    }, 10000);
    forceExitTimer.unref();

    // Close HTTP Server
    if (server) {
      await new Promise<void>((resolve) => {
        server?.close((err) => {
          if (err) console.error('Error closing HTTP server:', err);
          else console.log('✓ HTTP server closed.');
          resolve();
        });
      });
    }

    // Stop background workers
    if (workerCluster) {
      try {
        console.log('✓ Stopping worker cluster...');
        await Promise.all([
          workerCluster.ingestionWorker.close(),
          workerCluster.chatWorker.close(),
        ]);
        console.log('✓ Worker cluster shut down cleanly.');
      } catch (err: any) {
        console.error('Error stopping workers:', err.message);
      }
    }

    console.log('👋 Graceful shutdown complete. Bye!');
    process.exit(0);
  };

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));

  // Catch unexpected unhandled errors
  process.on('unhandledRejection', (reason: any) => {
    console.error('🚨 Unhandled Promise Rejection:', reason);
  });

  process.on('uncaughtException', (err: Error) => {
    console.error('🚨 Uncaught Exception:', err);
    shutdown('uncaughtException');
  });

  return server;
}

// Auto-start if executed directly (e.g. node dist/server.js or tsx src/server.ts)
startServer().catch((err) => {
  console.error('❌ Failed to start server:', err);
  process.exit(1);
});

export default server;
