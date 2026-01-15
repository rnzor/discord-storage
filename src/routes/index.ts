import { Router, Request, Response, NextFunction } from 'express';
import healthRoutes from './health';
import uploadRoutes from './upload';
import filesRoutes from './files';
import downloadRoutes from './download';
import shareRoutes from './share';
import { query } from '../db';
import { discordStorage } from '../discord/DiscordStorage';
import { AppError } from '../utils/AppError';

const router = Router();

// --- Routes ---

router.use('/health', healthRoutes);
router.use('/upload', uploadRoutes);
router.use('/files', filesRoutes);
router.use(downloadRoutes);
router.use('/share', shareRoutes);

// GET /stats
router.get('/stats', (async (req: Request, res: Response, next: NextFunction) => {
  try {
    const resAny = res as any;
    
    // Run queries in parallel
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

    resAny.json({
      success: true,
      totalFiles,
      totalSize,
      totalChunks,
      discordUsage: {
        messagesUsed: totalChunks,
        estimate: `${totalChunks} messages (25MB each)`
      }
    });
  } catch (err) {
    next(err);
  }
}) as any);

// GET /status
router.get('/status', (async (req: Request, res: Response, next: NextFunction) => {
  try {
    const resAny = res as any;
    
    let dbReady = false;
    try {
      await query('SELECT 1');
      dbReady = true;
    } catch (e) {
      console.error('Database health check failed:', e);
      dbReady = false;
    }

    const discordReady = discordStorage.isReady();

    resAny.json({
      api: "ok",
      discordReady,
      dbReady
    });
  } catch (err) {
    next(err);
  }
}) as any);

export default router;