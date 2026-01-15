import { Request, Response, NextFunction } from 'express';
import { AppError } from '../utils/AppError';
import { config } from '../config/env';

export const errorHandler = (
  err: Error | AppError,
  req: Request,
  res: Response,
  next: NextFunction
) => {
  let statusCode = 500;
  let errorCode = 'INTERNAL_SERVER_ERROR';
  let message = 'An unexpected error occurred';
  let details = undefined;

  if (err instanceof AppError) {
    statusCode = err.statusCode;
    message = err.message;
    errorCode = err.code || 'APP_ERROR';
  } else if ((err as any).type === 'entity.parse.failed') {
    // Body-parser error
    statusCode = 400;
    message = 'Invalid JSON payload';
    errorCode = 'INVALID_JSON';
  } else if ((err as any).code === 'LIMIT_FILE_SIZE') {
    statusCode = 413;
    message = 'File too large';
    errorCode = 'FILE_TOO_LARGE';
  } else if ((err as any).code === 'LIMIT_UNEXPECTED_FILE') {
    statusCode = 400;
    message = 'Unexpected file field';
    errorCode = 'INVALID_FILE_FIELD';
  }

  if (config.env === 'development' && !(err instanceof AppError)) {
    details = err.stack;
  }

  console.error(`[Error] ${errorCode}: ${message}`, err);

  // Fix: Cast res to any to access status and json methods
  (res as any).status(statusCode).json({
    success: false,
    error: {
      code: errorCode,
      message,
      details,
    },
  });
};