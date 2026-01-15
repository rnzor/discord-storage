import { Router, Request, Response, NextFunction } from 'express';
import Joi from 'joi';
import { query } from '../db';
import { discordStorage } from '../discord/DiscordStorage';
import { AppError } from '../utils/AppError';
import { validate, schemas } from '../middleware/validate';

const router = Router();

const downloadParam = validate({
  params: Joi.object({ id: schemas.uuid }),
});

// GET /files/:id/download
router.get('/files/:id/download', downloadParam, (async (req: Request, res: Response, next: NextFunction) => {
  try {
    const reqAny = req as any;
    const resAny = res as any;
    const { id } = reqAny.params;
    const requestId = reqAny.id || 'unknown';

    const fileRes = await query("SELECT * FROM files WHERE id = $1 AND status != 'deleted'", [id]);
    if (fileRes.rows.length === 0) {
      return next(new AppError('File not found', 404));
    }
    const file = fileRes.rows[0];

    const chunksRes = await query('SELECT * FROM chunks WHERE file_id = $1 ORDER BY idx ASC', [id]);
    if (chunksRes.rows.length === 0) {
      return next(new AppError('File content not found', 404));
    }

    if (!discordStorage.isReady()) {
      return next(new AppError('Storage service unavailable', 503));
    }

    resAny.setHeader('Content-Type', file.mime_type || 'application/octet-stream');
    resAny.setHeader('Content-Disposition', `attachment; filename="${file.name}"`);
    resAny.setHeader('Content-Length', file.size);

    console.log(`[Download:${requestId}] Starting: ${file.name} (${chunksRes.rows.length} chunks)`);

    for (const chunk of chunksRes.rows) {
      try {
        const buffer = await discordStorage.downloadChunk(chunk.discord_message_id);
        resAny.write(buffer);
      } catch (err) {
        const error = err as Error;
        console.error(`[Download:${requestId}] Error chunk ${chunk.idx}:`, error.message);

        if (!resAny.headersSent) {
          return next(new AppError('Failed to retrieve file chunk from storage', 502));
        } else {
          resAny.end();
          return;
        }
      }
    }

    console.log(`[Download:${requestId}] Complete: ${file.name}`);
    resAny.end();

  } catch (err) {
    next(err);
  }
}) as any);

export default router;
