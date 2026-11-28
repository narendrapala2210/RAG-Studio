import { NextFunction, Request, Response } from 'express';
import { appConfig } from '../config/index.js';
import { cryptoService, JWTPayload } from '../services/auth/index.js';
import { UserContext } from '../types/index.js';

declare global {
  namespace Express {
    interface Request {
      userContext?: UserContext;
      authenticatedUser?: JWTPayload;
    }
  }
}

export function authContextMiddleware(req: Request, res: Response, next: NextFunction) {
  // 1. Extract Bearer token from Authorization header
  const authHeader = req.headers.authorization;
  let verifiedUserId: string | null = null;
  let payload: JWTPayload | null = null;

  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.slice(7).trim();
    payload = cryptoService.verifyToken(token);
    if (payload) {
      verifiedUserId = payload.userId;
      req.authenticatedUser = payload;
    } else if (appConfig.auth.requireAuth) {
      return res.status(401).json({ error: 'Invalid or expired authorization token.' });
    }
  }

  // 2. If token is valid, use verified user ID
  if (verifiedUserId) {
    req.userContext = { userId: verifiedUserId };
    return next();
  }

  // 3. If auth is strictly required and no valid token was provided
  if (appConfig.auth.requireAuth) {
    return res.status(401).json({ error: 'Authentication required. Please sign in.' });
  }

  // 4. Safe fallback for dev / testing mode
  const fallbackUserId =
    (req.headers['x-user-id'] as string) ||
    (req.query.userId as string) ||
    (req.body?.userId as string) ||
    'default_user';

  req.userContext = { userId: fallbackUserId };
  next();
}

export function requireAuth(req: Request, res: Response, next: NextFunction) {
  if (!req.authenticatedUser && appConfig.auth.requireAuth) {
    return res.status(401).json({ error: 'Authentication required. Please sign in.' });
  }
  next();
}
