import cors from 'cors';
import express, { Express, NextFunction, Request, Response } from 'express';
import helmet from 'helmet';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { appConfig, checkRedisHealth } from './config';
import { logger } from './core';
import { checkMongoHealth } from './infrastructure';
import { apiRouter } from './routes';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const publicPath = path.resolve(__dirname, '../public');

/**
 * Creates and configures the Express application instance
 */
export function createApp(): Express {
  const app = express();

  // 1. Production HTTP Security Headers (CSP, HSTS, X-Frame-Options, X-Content-Type-Options)
  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'", "'unsafe-inline'"],
          styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
          fontSrc: ["'self'", 'https://fonts.gstatic.com'],
          imgSrc: ["'self'", 'data:', 'blob:'],
          connectSrc: ["'self'"],
        },
      },
      crossOriginEmbedderPolicy: false,
    })
  );

  // 2. Production CORS with configurable domain whitelist
  const allowed = appConfig.server.allowedOrigins;
  app.use(
    cors({
      origin:
        allowed === '*'
          ? '*'
          : (origin, callback) => {
              if (!origin || (Array.isArray(allowed) && allowed.includes(origin))) {
                callback(null, true);
              } else {
                callback(new Error(`CORS origin '${origin}' not allowed by security policy.`));
              }
            },
      methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization', 'x-user-id'],
      credentials: true,
    })
  );
  app.use(express.json({ limit: '15mb' }));
  app.use(express.urlencoded({ extended: true, limit: '15mb' }));

  // Liveness / readiness probe for health checks & container orchestration
  app.get('/health', async (_req: Request, res: Response) => {
    const mongoHealth = await checkMongoHealth();
    const redisHealth = await checkRedisHealth();

    res.status(200).json({
      status: 'ok',
      uptime: process.uptime(),
      timestamp: new Date().toISOString(),
      environment: appConfig.server.nodeEnv,
      services: {
        mongodb: mongoHealth.ok ? 'connected' : 'disconnected',
        redis: redisHealth.ok ? 'connected' : 'disconnected',
        defaultVectorStore: appConfig.defaults.vectorStore,
      },
    });
  });

  // Serve static UI frontend
  app.use(express.static(publicPath));

  // Mount API Router
  app.use('/api', apiRouter);

  // Client-side routing fallback (SPA index.html)
  app.use((req: Request, res: Response, next: NextFunction) => {
    if (req.method === 'GET' && !req.path.startsWith('/api') && !req.path.startsWith('/admin')) {
      return res.sendFile(path.join(publicPath, 'index.html'));
    }
    next();
  });

  // 404 handler for unmatched API routes
  app.use((req: Request, res: Response, next: NextFunction) => {
    if (req.path.startsWith('/api')) {
      return res.status(404).json({
        error: `Route not found: ${req.method} ${req.originalUrl}`,
      });
    }
    next();
  });

  // Centralized production-grade error handling middleware
  app.use((err: any, _req: Request, res: Response, _next: NextFunction) => {
    const statusCode = err.status || err.statusCode || 500;
    const isProduction = appConfig.server.isProduction;

    logger.error({ err, path: _req.path, method: _req.method }, '[App:Error] Request failed');

    res.status(statusCode).json({
      success: false,
      error: err.message || 'Internal Server Error',
      ...(isProduction ? {} : { stack: err.stack }),
    });
  });

  return app;
}

export const app: Express = createApp();
export default app;
