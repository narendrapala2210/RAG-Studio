import http from 'node:http';
import { app } from './app';
import { appConfig, checkRedisHealth } from './config';
import { createBullBoardDashboard } from './dashboard';
import { checkMongoHealth, connectMongo, disconnectMongo } from './infrastructure';
import { cryptoService } from './services/auth';
import { startWorkers } from './workers';

let server: http.Server | null = null;
let isShuttingDown = false;

/**
 * Admin authentication guard for Bull-Board dashboard
 */
const adminQueueAuth = (req: any, res: any, next: any) => {
  // Allow unauthenticated local dev when auth is not strictly required
  if (!appConfig.auth.requireAuth) {
    return next();
  }
  const authHeader = req.headers.authorization;
  const token = authHeader?.startsWith('Bearer ') ? authHeader.slice(7) : (req.query.token as string);
  if (!token) {
    res.setHeader('WWW-Authenticate', 'Bearer');
    return res.status(401).send('Unauthorized: Admin authorization token required to access queue dashboard.');
  }
  const payload = cryptoService.verifyToken(token);
  if (!payload || payload.role !== 'admin') {
    return res.status(403).send('Forbidden: Admin role required to access queue dashboard.');
  }
  next();
};

/**
 * Boots the HTTP server and initializes infrastructure services (MongoDB, Redis, BullMQ, Bull-Board)
 */
export async function startServer(): Promise<http.Server> {
  const PORT = appConfig.server.port || 3000;

  // 1. Connect MongoDB
  await connectMongo();
  const mongoHealth = await checkMongoHealth();
  if (mongoHealth.ok) {
    console.log(` 🍃 MongoDB: Connected (${appConfig.mongodb.uri})`);
  } else {
    console.log(` ℹ️  MongoDB is offline (${mongoHealth.message}). Operating with repository resilience.`);
    console.log(`    (To start MongoDB: npm run mongo:up)`);
  }

  // 2. Check Redis infrastructure health for BullMQ queues
  const redisHealth = await checkRedisHealth();
  let workerCluster: Awaited<ReturnType<typeof startWorkers>> | null = null;

  if (redisHealth.ok) {
    try {
      const bullBoardRouter = createBullBoardDashboard();
      app.use('/admin/queues', adminQueueAuth, bullBoardRouter);
      console.log(` 📊 BullMQ Queue Dashboard: http://localhost:${PORT}/admin/queues`);
    } catch (err: any) {
      console.warn('[Bull-Board] Failed to mount dashboard:', err.message);
    }
    if (process.env.RUN_WORKERS !== 'false') {
      workerCluster = await startWorkers();
    } else {
      console.log(' ℹ️  In-process workers disabled (RUN_WORKERS=false). Delegating jobs to dedicated worker cluster.');
    }
  } else {
    console.log(` ℹ️  Redis is offline. Operating in direct synchronous fallback.`);
    console.log(`    (To start Redis & BullMQ queues: npm run redis:up)`);
  }

  // 3. Start HTTP server
  server = http.createServer(app);

  server.listen(PORT, () => {
    console.log(`=======================================================`);
    console.log(` 🚀 Scalable RAG Server running on http://localhost:${PORT}`);
    console.log(` 📚 Default LLM: ${appConfig.defaults.llmProvider}`);
    console.log(` 🗄️  Default Vector Store: ${appConfig.defaults.vectorStore}`);
    console.log(` 🍃 Database: MongoDB (Mongoose)`);
    console.log(` 🌐 Environment: ${appConfig.server.nodeEnv}`);
    console.log(` 💡 Interactive UI: http://localhost:${PORT}`);
    console.log(`=======================================================`);
  });

  // 4. Graceful shutdown handler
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

    // Disconnect MongoDB cleanly
    try {
      await disconnectMongo();
      console.log('✓ MongoDB disconnected.');
    } catch (err: any) {
      console.error('Error disconnecting MongoDB:', err.message);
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
