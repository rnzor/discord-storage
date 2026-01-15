import fs from 'fs';
import path from 'path';
import app from './app';
import { config } from './config/env';
import { discordStorage } from './discord/DiscordStorage';
import { close as closeDb } from './db';

const SHUTDOWN_TIMEOUT_MS = 30000;

let server: ReturnType<typeof app.listen> | null = null;
let isShuttingDown = false;
const startTime = Date.now();

const port = config.port || 3000;

// Read version from package.json at startup
let APP_VERSION = '1.0.0';
try {
  const packageJsonPath = path.resolve(__dirname, '..', 'package.json');
  const packageJson = JSON.parse(fs.readFileSync(packageJsonPath, 'utf-8'));
  APP_VERSION = packageJson.version || APP_VERSION;
} catch (err) {
  // Use default version
}

async function startServer() {
  console.log(`[Server] Starting Discord Storage v${APP_VERSION}...`);
  console.log(`[Server] Environment: ${config.env}`);

  // Ensure temp upload directory exists
  const tempDir = config.tempUploadDir;
  try {
    fs.mkdirSync(tempDir, { recursive: true });
    console.log(`[Server] Temp directory ready: ${tempDir}`);
  } catch (err) {
    console.error(`[Server] Failed to create temp directory ${tempDir}:`, err);
  }

  // Initialize Discord Service and wait for ready
  console.log('[Server] Starting Discord Storage Service...');
  try {
    await discordStorage.init();
    await new Promise(resolve => setTimeout(resolve, 1000));

    if (discordStorage.isReady()) {
      console.log('[Server] ✅ Discord Storage Service ready');
    } else {
      console.warn('[Server] ⚠️ Discord Storage Service not ready - uploads will fail');
    }
  } catch (error) {
    console.error('[Server] ❌ Failed to initialize Discord Storage:', error);
  }

  const corsOriginList = Array.isArray(config.corsOrigins) ? config.corsOrigins.join(', ') : config.corsOrigins;

  server = app.listen(port, () => {
    console.log(`[Server] ✅ Running on port ${port}`);
    console.log(`[Server] CORS origins: ${corsOriginList || '(all)'}`);
    console.log(`[Server] Health check: http://localhost:${port}/api/v1/health`);
    console.log(`[Server] Status check: http://localhost:${port}/api/v1/status`);
  });

  console.log(`[Server] Server started in ${Math.floor((Date.now() - startTime) / 1000)}s`);
}

async function gracefulShutdown(exitCode: number = 0) {
  if (isShuttingDown) {
    console.log('[Server] Shutdown already in progress...');
    return;
  }
  isShuttingDown = true;

  console.log('[Server] 🛑 Starting graceful shutdown...');
  const shutdownStart = Date.now();
  const timeout = SHUTDOWN_TIMEOUT_MS;

  try {
    // 1. Close HTTP server
    if (server) {
      console.log('[Server] Closing HTTP server...');
      await new Promise<void>((resolve) => {
        server!.close((err) => {
          if (err) {
            console.error('[Server] Error closing HTTP server:', err.message);
          } else {
            console.log('[Server] HTTP server closed');
          }
          resolve();
        });
      });
    }

    // 2. Close Discord client
    console.log('[Server] Destroying Discord client...');
    try {
      await discordStorage.destroy();
    } catch (err: any) {
      console.error('[Server] Error destroying Discord client:', err?.message || err);
    }

    // 3. Close database pool
    console.log('[Server] Closing database pool...');
    try {
      await closeDb();
      console.log('[Server] Database pool closed');
    } catch (err: any) {
      console.error('[Server] Error closing database pool:', err?.message || err);
    }

    const elapsed = Date.now() - shutdownStart;
    console.log(`[Server] ✅ Graceful shutdown completed in ${elapsed}ms`);

  } catch (err: any) {
    console.error('[Server] Error during shutdown:', err?.message || err);
  }

  if (Date.now() - shutdownStart > timeout) {
    console.warn(`[Server] ⏰ Shutdown exceeded ${timeout}ms timeout`);
    process.exit(1);
  }

  process.exit(exitCode);
}

function setupSignalHandlers() {
  let exitCount = 0;

  const handleSignal = (signal: string) => {
    exitCount++;
    console.log(`[Server] 👋 ${signal} received`);

    if (exitCount === 1) {
      console.log('[Server] Initiating graceful shutdown (Ctrl+C again to force)...');
      gracefulShutdown(0);
    } else {
      console.log('[Server] ⚠️ Forced shutdown');
      process.exit(1);
    }
  };

  process.on('SIGTERM', () => handleSignal('SIGTERM'));
  process.on('SIGINT', () => handleSignal('SIGINT'));
}

function setupExceptionHandlers() {
  process.on('uncaughtException', (err: Error) => {
    console.error('[Server] 💥 Uncaught Exception:', err.name, err.message);
    console.error(err.stack);
    gracefulShutdown(1);
  });

  process.on('unhandledRejection', (reason: any) => {
    console.error('[Server] 💥 Unhandled Rejection:', reason?.message || reason);
    gracefulShutdown(1);
  });
}

setupExceptionHandlers();
setupSignalHandlers();
startServer();
