import { Router, Request, Response, NextFunction } from 'express';
import Joi from 'joi';
import { query } from '../db';
import { discordStorage } from '../discord/DiscordStorage';
import { AppError } from '../utils/AppError';
import { validate, schemas } from '../middleware/validate';

const router = Router();

const tokenParam = validate({
  params: Joi.object({ token: schemas.token }),
});

// GET /:token - Get Share Metadata
router.get('/:token', tokenParam, (async (req: Request, res: Response, next: NextFunction) => {
  try {
    const reqAny = req as any;
    const { token } = reqAny.params;

    const shareRes = await query(
      `SELECT s.*, f.name, f.size, f.mime_type, f.created_at as uploaded_at, f.status
       FROM shares s
       JOIN files f ON s.file_id = f.id
       WHERE s.token = $1`,
      [token]
    );

    if (shareRes.rows.length === 0) {
      return next(new AppError('Share link invalid', 404));
    }

    const share = shareRes.rows[0];

    if (share.status === 'deleted') {
      return next(new AppError('File has been deleted', 410));
    }

    if (share.expires_at && new Date(share.expires_at) < new Date()) {
      return next(new AppError('Share link expired', 410));
    }

    if (share.max_downloads > 0 && (share.download_count || 0) >= share.max_downloads) {
      return next(new AppError('Max downloads reached', 410));
    }

    (res as any).json({
      success: true,
      file: {
        id: share.file_id,
        name: share.name,
        size: parseInt(share.size),
        mimeType: share.mime_type,
        uploadedAt: share.uploaded_at,
        expiresAt: share.expires_at
      }
    });
  } catch (err) {
    next(err);
  }
}) as any);

// GET /:token/download - Download Shared File
router.get('/:token/download', tokenParam, (async (req: Request, res: Response, next: NextFunction) => {
  try {
    const reqAny = req as any;
    const resAny = res as any;
    const { token } = reqAny.params;
    const requestId = reqAny.id || 'unknown';

    const shareRes = await query(
      `SELECT s.*, f.id as file_id, f.name, f.size, f.mime_type, f.status
       FROM shares s
       JOIN files f ON s.file_id = f.id
       WHERE s.token = $1`,
      [token]
    );

    if (shareRes.rows.length === 0) {
      return next(new AppError('Share link invalid', 404));
    }

    const share = shareRes.rows[0];

    if (share.status === 'deleted') return next(new AppError('File has been deleted', 410));
    if (share.expires_at && new Date(share.expires_at) < new Date()) return next(new AppError('Share link expired', 410));
    if (share.max_downloads > 0 && (share.download_count || 0) >= share.max_downloads) return next(new AppError('Max downloads reached', 410));

    await query('UPDATE shares SET download_count = COALESCE(download_count, 0) + 1 WHERE token = $1', [token]);

    if (!discordStorage.isReady()) {
      return next(new AppError('Storage service unavailable', 503));
    }

    const chunksRes = await query('SELECT * FROM chunks WHERE file_id = $1 ORDER BY idx ASC', [share.file_id]);
    if (chunksRes.rows.length === 0) {
      return next(new AppError('File content not found', 404));
    }

    resAny.setHeader('Content-Type', share.mime_type || 'application/octet-stream');
    resAny.setHeader('Content-Disposition', `attachment; filename="${share.name}"`);
    resAny.setHeader('Content-Length', share.size);

    console.log(`[Share:${requestId}] Downloading: ${share.name} (${chunksRes.rows.length} chunks)`);

    for (const chunk of chunksRes.rows) {
      try {
        const buffer = await discordStorage.downloadChunk(chunk.discord_message_id);
        resAny.write(buffer);
      } catch (err) {
        const error = err as Error;
        console.error(`[Share:${requestId}] Error chunk ${chunk.idx}:`, error.message);
        if (!resAny.headersSent) {
          return next(new AppError('Failed to retrieve file chunk from storage', 502));
        } else {
          resAny.end();
          return;
        }
      }
    }

    console.log(`[Share:${requestId}] Complete: ${share.name}`);
    resAny.end();
  } catch (err) {
    next(err);
  }
}) as any);

export default router;
