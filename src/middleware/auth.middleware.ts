import { NextFunction, Request, Response } from 'express';
import { UserContext } from '../types/index.js';

declare global {
  namespace Express {
    interface Request {
      userContext?: UserContext;
    }
  }
}

export function authContextMiddleware(req: Request, res: Response, next: NextFunction) {
  const tenantId =
    (req.headers['x-tenant-id'] as string) ||
    (req.query.tenantId as string) ||
    (req.body?.tenantId as string) ||
    'default_tenant';

  const userId =
    (req.headers['x-user-id'] as string) ||
    (req.query.userId as string) ||
    (req.body?.userId as string) ||
    'default_user';

  req.userContext = { tenantId, userId };
  next();
}
