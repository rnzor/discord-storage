import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import compression from 'compression';
import { config } from './config/env';
import routes from './routes';
import { errorHandler } from './middleware/errorHandler';
import { rateLimiter } from './middleware/rateLimiter';
import { AppError } from './utils/AppError';

const app = express();

// Security Middleware
app.use(helmet() as any);
app.use(cors({
  origin: config.frontendUrl,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
}));

// Performance & Logging
app.use(compression() as any);
app.use(morgan('dev') as any);

// Body Parsing - Increase limits for large file uploads
// Fix: Cast to any to avoid overload mismatch between NextHandleFunction and PathParams
app.use(express.json({ limit: '500mb' }) as any);
app.use(express.urlencoded({ extended: true, limit: '500mb' }) as any);

// Global Rate Limiting
app.use(rateLimiter);

// API Routes
app.use('/api/v1', routes);

// 404 Handler
app.all('*', (req, res, next) => {
  next(new AppError(`Can't find ${req.originalUrl} on this server!`, 404, 'ROUTE_NOT_FOUND'));
});

// Global Error Handler
app.use(errorHandler);

export default app;