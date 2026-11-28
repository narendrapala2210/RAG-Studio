import { NextFunction, Request, Response } from 'express';

interface RateLimitConfig {
  windowMs: number; // Duration of window (e.g. 60,000ms = 1 min)
  maxRequests: number; // Max requests allowed per window
  message?: string;
}

export function createRateLimiter(config: RateLimitConfig) {
  const hits = new Map<string, { count: number; resetAt: number }>();

  return (req: Request, res: Response, next: NextFunction) => {
    const tenantId = req.userContext?.tenantId || 'global';
    const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
    const key = `${tenantId}:${clientIp}`;

    const now = Date.now();
    const record = hits.get(key);

    if (!record || now > record.resetAt) {
      hits.set(key, { count: 1, resetAt: now + config.windowMs });
      return next();
    }

    if (record.count >= config.maxRequests) {
      res.setHeader('Retry-After', Math.ceil((record.resetAt - now) / 1000));
      return res.status(429).json({
        error: config.message || 'Rate limit exceeded. Please wait a moment before trying again.',
        retryAfterSeconds: Math.ceil((record.resetAt - now) / 1000),
      });
    }

    record.count++;
    next();
  };
}
