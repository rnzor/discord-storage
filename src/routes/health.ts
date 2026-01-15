import { Router, Request, Response } from 'express';
import { query } from '../db';
import { discordStorage } from '../discord/DiscordStorage';

const router = Router();

router.get('/', async (_req: Request, res: Response) => {
  const reqAny = _req as any;
  const requestId = reqAny.id || 'unknown';

  (res as any).status(200).json({
    success: true,
    data: {
      status: 'healthy',
      uptime: process.uptime(),
      timestamp: new Date().toISOString(),
      requestId
    },
  });
});

export default router;
