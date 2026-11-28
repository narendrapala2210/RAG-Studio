import cors from 'cors';
import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { env } from './config/env.js';
import { checkRedisHealth } from './config/redis.js';
import { createBullBoardDashboard } from './dashboard/bull-board.js';
import apiRouter from './routes/api.routes.js';
import { startWorkers } from './workers/index.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();

// Middlewares
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Serve static frontend UI
const publicPath = path.resolve(__dirname, '../public');
app.use(express.static(publicPath));

// API Router
app.use('/api', apiRouter);

// Fallback to index.html for client-side routing
app.get('/', (req, res, next) => {
  if (req.path.startsWith('/api') || req.path.startsWith('/admin')) {
    return next();
  }
  res.sendFile(path.join(publicPath, 'index.html'));
});

// Error handling middleware
app.use((err: any, req: express.Request, res: express.Response, next: express.NextFunction) => {
  console.error('Unhandled Server Error:', err);
  res.status(500).json({
    error: err.message || 'Internal Server Error',
  });
});

const PORT = env.PORT || 3000;

app.listen(PORT, async () => {
  console.log(`=======================================================`);
  console.log(` 🚀 Scalable RAG Server running on http://localhost:${PORT}`);
  console.log(` 📚 Default LLM: ${env.DEFAULT_LLM_PROVIDER}`);
  console.log(` 🗄️  Default Vector Store: ${env.DEFAULT_VECTOR_STORE}`);
  console.log(` 💡 Interactive UI: http://localhost:${PORT}`);

  // Check Redis status for BullMQ queues
  const redisHealth = await checkRedisHealth();
  if (redisHealth.ok) {
    try {
      const bullBoardRouter = createBullBoardDashboard();
      app.use('/admin/queues', bullBoardRouter);
      console.log(` 📊 BullMQ Queue Dashboard: http://localhost:${PORT}/admin/queues`);
    } catch (err: any) {
      console.warn('[Bull-Board] Failed to mount dashboard:', err.message);
    }
    startWorkers();
  } else {
    console.log(` ℹ️  Redis is offline. Operating in direct synchronous fallback.`);
    console.log(`    (To start Redis & BullMQ queues: npm run redis:up)`);
  }
  console.log(`=======================================================`);
});

export default app;
