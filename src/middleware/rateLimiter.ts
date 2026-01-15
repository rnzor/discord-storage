import { Request, Response, NextFunction } from 'express';
import { AppError } from '../utils/AppError';

interface RateLimitStore {
  [key: string]: {
    count: number;
    resetTime: number;
  };
}

const store: RateLimitStore = {};
const WINDOW_MS = 15 * 60 * 1000; // 15 minutes
const MAX_REQUESTS = 100; // Limit each IP to 100 requests per window

// Cleanup interval
setInterval(() => {
  const now = Date.now();
  for (const key in store) {
    if (store[key].resetTime < now) {
      delete store[key];
    }
  }
}, WINDOW_MS);

export const rateLimiter = (req: Request, res: Response, next: NextFunction) => {
  // Fix: Cast req to any to access ip and socket properties
  const reqAny = req as any;
  const ip = reqAny.ip || reqAny.socket?.remoteAddress || 'unknown';
  const now = Date.now();

  if (!store[ip]) {
    store[ip] = {
      count: 1,
      resetTime: now + WINDOW_MS,
    };
  } else {
    if (now > store[ip].resetTime) {
      store[ip] = {
        count: 1,
        resetTime: now + WINDOW_MS,
      };
    } else {
      store[ip].count++;
    }
  }

  if (store[ip].count > MAX_REQUESTS) {
    return next(new AppError('Too many requests, please try again later.', 429, 'RATE_LIMIT_EXCEEDED'));
  }

  next();
};