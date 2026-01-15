import { Router, Request, Response, NextFunction } from 'express';
import healthRoutes from './health';
import uploadRoutes from './upload';
import filesRoutes from './files';
import downloadRoutes from './download';
import shareRoutes from './share';
import { query } from '../db';
import { discordStorage } from '../discord/DiscordStorage';
import packageJson from '../../package.json';

const router = Router();

const START_TIME = Date.now();
const APP_VERSION = packageJson.version || '1.0.0';

router.use('/health', healthRoutes);
router.use('/upload', uploadRoutes);
router.use('/files', filesRoutes);
router.use(downloadRoutes);
router.use('/share', shareRoutes);

// GET /stats
router.get('/stats', (async (req: Request, res: Response, next: NextFunction) => {
  try {
    const reqAny = req as any;
    const requestId = reqAny.id || 'unknown';
    const resAny = res as any;

    const [filesRes, chunksRes] = await Promise.all([
      query(`
        SELECT
          COUNT(*) as total_files,
          COALESCE(SUM(size), 0) as total_size
        FROM files
        WHERE status = 'complete'
      `),
      query('SELECT COUNT(*) as total_chunks FROM chunks')
    ]);

    const fileRow = filesRes.rows[0];
    const chunkRow = chunksRes.rows[0];

    const totalFiles = parseInt(fileRow.total_files || '0', 10);
    const totalSize = parseInt(fileRow.total_size || '0', 10);
    const totalChunks = parseInt(chunkRow.total_chunks || '0', 10);

    console.log(`[Stats:${requestId}] Files: ${totalFiles}, Chunks: ${totalChunks}`);

    resAny.json({
      success: true,
      totalFiles,
      totalSize,
      totalChunks,
      discordUsage: {
        messagesUsed: totalChunks,
        estimate: `${totalChunks} messages (5MB each)`
      }
    });
  } catch (err) {
    next(err);
  }
}) as any);

// GET /status
router.get('/status', (async (req: Request, res: Response, next: NextFunction) => {
  try {
    const reqAny = req as any;
    const requestId = reqAny.id || 'unknown';
    const resAny = res as any;

    let dbReady = false;
    try {
      await query('SELECT 1');
      dbReady = true;
    } catch (e) {
      console.error(`[Status:${requestId}] Database health check failed`);
      dbReady = false;
    }

    const discordReady = discordStorage.isReady();

    console.log(`[Status:${requestId}] dbReady: ${dbReady}, discordReady: ${discordReady}`);

    const uptimeSeconds = Math.floor((Date.now() - START_TIME) / 1000);

    resAny.json({
      api: 'ok',
      requestId,
      dbReady,
      discordReady,
      uptimeSeconds,
      version: APP_VERSION,
      timestamp: new Date().toISOString()
    });
  } catch (err) {
    next(err);
  }
}) as any);

export default router;
