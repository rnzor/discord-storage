import express, { Request, Response, NextFunction } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import compression from 'compression';
import { config } from './config/env';
import routes from './routes';
import webdavRoutes from './routes/webdav';
import { errorHandler } from './middleware/errorHandler';
import { rateLimiter } from './middleware/rateLimiter';
import { requestId } from './middleware/requestId';
import { AppError } from './utils/AppError';

const app = express();
const DAV_PATH = config.webdavAuth.basePath;

// Request ID middleware first
app.use(requestId);

// Register custom morgan token for request ID
morgan.token('id', (req: Request) => {
  const reqAny = req as any;
  return reqAny.id || 'unknown';
});

// Custom morgan format with request ID
const morganFormat = ':id :method :url :status :response-time ms :res[content-length]';
app.use(morgan(morganFormat, {
  stream: {
    write: (message: string) => {
      console.log(message.trim());
    },
  },
} as any));

// Build CORS allowlist from environment
function buildCorsAllowlist(): string[] {
  if (config.corsOrigins && config.corsOrigins.length > 0) {
    return config.corsOrigins;
  }

  if (config.frontendUrl) {
    return Array.isArray(config.frontendUrl) ? config.frontendUrl : [config.frontendUrl];
  }

  return [];
}

// Check if origin is allowed
function isOriginAllowed(origin: string | undefined): boolean {
  // Allow requests without Origin header (e.g., curl, server-to-server)
  if (!origin) {
    return true;
  }

  const allowlist = buildCorsAllowlist();

  // In development with no allowlist, allow all
  if (config.env !== 'production' && allowlist.length === 0) {
    return true;
  }

  return allowlist.includes(origin);
}

// CORS preflight handler for strict origin checking
app.options('*', (req: Request, res: Response, next: NextFunction) => {
  const origin = req.headers.origin;
  if (!isOriginAllowed(origin as string)) {
    return res.status(403).json({
      success: false,
      error: {
        code: 'CORS_NOT_ALLOWED',
        message: 'Origin not allowed by CORS policy',
      },
    });
  }
  next();
});

// Security Middleware
app.use(helmet() as any);
app.use(cors({
  origin: (origin, callback) => {
    if (isOriginAllowed(origin)) {
      callback(null, true);
    } else {
      callback(new Error('Not allowed by CORS'));
    }
  },
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Request-ID'],
  credentials: true,
  optionsSuccessStatus: 204,
}));

// Performance & Logging
app.use(compression() as any);

// Body Parsing
app.use(express.json({ limit: '50mb' }) as any);
app.use(express.urlencoded({ extended: true, limit: '50mb' }) as any);

// Global Rate Limiting
app.use(rateLimiter);

// API Routes
app.use('/api/v1', routes);

// WebDAV Routes (if enabled)
if (config.webdavAuth.enabled) {
  app.use(DAV_PATH, webdavRoutes);
}

// 404 Handler
app.all('*', (req: Request, res: Response, next: NextFunction) => {
  next(new AppError(`Can't find ${req.originalUrl} on this server!`, 404, 'ROUTE_NOT_FOUND'));
});

// Global Error Handler
app.use(errorHandler);

export default app;
