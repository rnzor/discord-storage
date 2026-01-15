import { Request, Response, NextFunction } from 'express';
import { v4 as uuidv4 } from 'uuid';

declare global {
  namespace Express {
    interface Request {
      id: string;
    }
  }
}

export const requestId = (_req: Request, res: Response, next: NextFunction): void => {
  const reqId = _req.headers['x-request-id'] as string || uuidv4();
  (_req as any).id = reqId;
  res.setHeader('X-Request-ID', reqId);
  next();
};
