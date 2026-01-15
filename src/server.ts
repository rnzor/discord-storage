import fs from 'fs';
import path from 'path';
import app from './app';
import { config } from './config/env';
import { discordStorage } from './discord/DiscordStorage';

// Handle uncaught exceptions (synchronous)
(process as any).on('uncaughtException', (err: Error) => {
  console.error('UNCAUGHT EXCEPTION! 💥 Shutting down...');
  console.error(err.name, err.message);
  (process as any).exit(1);
});

const port = config.port || 3000;

async function startServer() {
  // Ensure temp upload directory exists
  const tempDir = config.tempUploadDir;
  try {
    fs.mkdirSync(tempDir, { recursive: true });
    console.log(`✅ Temp upload directory ready: ${tempDir}`);
  } catch (err) {
    console.error(`❌ Failed to create temp directory ${tempDir}:`, err);
  }

  // Initialize Discord Service and wait for ready
  console.log('Starting Discord Storage Service...');
  try {
    await discordStorage.init();
    // Give a moment for the ready event to process
    await new Promise(resolve => setTimeout(resolve, 1000));

    if (discordStorage.isReady()) {
      console.log('✅ Discord Storage Service ready');
    } else {
      console.warn('⚠️ Discord Storage Service not ready - uploads will fail');
    }
  } catch (error) {
    console.error('❌ Failed to initialize Discord Storage:', error);
  }

  const server = app.listen(port, () => {
    console.log(`Server running in ${config.env} mode on port ${port}`);
    console.log(`Allowed CORS Origin: ${config.frontendUrl}`);
  });

  // Handle unhandled rejections (asynchronous)
  (process as any).on('unhandledRejection', (err: Error) => {
    console.error('UNHANDLED REJECTION! 💥 Shutting down...');
    console.error(err.name, err.message);
    server.close(() => {
      (process as any).exit(1);
    });
  });

  // Handle SIGTERM (e.g., Heroku shutdown)
  (process as any).on('SIGTERM', () => {
    console.log('👋 SIGTERM RECEIVED. Shutting down gracefully');
    server.close(() => {
      console.log('💥 Process terminated!');
    });
  });
}

startServer();