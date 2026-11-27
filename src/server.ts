import cors from 'cors';
import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { env } from './config/env.js';
import apiRouter from './routes/api.routes.js';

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
app.get('*', (req, res, next) => {
  if (req.path.startsWith('/api')) {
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

app.listen(PORT, () => {
  console.log(`=======================================================`);
  console.log(` 🚀 RAG Demo Server running on http://localhost:${PORT}`);
  console.log(` 📚 Default LLM: ${env.DEFAULT_LLM_PROVIDER}`);
  console.log(` 🗄️  Default Vector Store: ${env.DEFAULT_VECTOR_STORE}`);
  console.log(` 💡 Interactive UI: http://localhost:${PORT}`);
  console.log(`=======================================================`);
});

export default app;
