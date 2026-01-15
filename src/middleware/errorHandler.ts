import { Request, Response, NextFunction } from 'express';
import { AppError } from '../utils/AppError';
import { config } from '../config/env';

export const errorHandler = (
  err: Error | AppError,
  req: Request,
  res: Response,
  _next: NextFunction
) => {
  const reqAny = req as any;
  const requestId = reqAny.id || 'unknown';

  let statusCode = 500;
  let errorCode = 'INTERNAL_SERVER_ERROR';
  let message = 'An unexpected error occurred';
  let details = undefined;

  if (err instanceof AppError) {
    statusCode = err.statusCode;
    message = err.message;
    errorCode = err.code || 'APP_ERROR';
  } else if ((err as any).type === 'entity.parse.failed') {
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
  } else if (err.message === 'Not allowed by CORS') {
    statusCode = 403;
    errorCode = 'CORS_NOT_ALLOWED';
    message = 'Origin not allowed by CORS policy';
  }

  if (config.env === 'development' && !(err instanceof AppError)) {
    details = err.stack;
  }

  console.error(`[Error:${requestId}] ${errorCode}: ${message}`);

  if (!res.headersSent) {
    (res as any).status(statusCode).json({
      success: false,
      error: {
        code: errorCode,
        message,
        details,
        requestId
      },
    });
  }
};
