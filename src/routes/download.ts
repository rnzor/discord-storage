import { Router, Request, Response, NextFunction } from 'express';
import { query } from '../db';
import { discordStorage } from '../discord/DiscordStorage';
import { AppError } from '../utils/AppError';

const router = Router();

// GET /files/:id/download
router.get('/files/:id/download', (async (req: Request, res: Response, next: NextFunction) => {
  try {
    const reqAny = req as any;
    const resAny = res as any;
    const { id } = reqAny.params;

    // 1. Fetch file metadata (Ensure not deleted)
    const fileRes = await query("SELECT * FROM files WHERE id = $1 AND status != 'deleted'", [id]);
    if (fileRes.rows.length === 0) {
      return next(new AppError('File not found', 404));
    }
    const file = fileRes.rows[0];

    // 2. Fetch chunks metadata
    // Ensure we get them in order to reassemble the file correctly
    const chunksRes = await query('SELECT * FROM chunks WHERE file_id = $1 ORDER BY idx ASC', [id]);
    if (chunksRes.rows.length === 0) {
      return next(new AppError('File content not found', 404));
    }

    if (!discordStorage.isReady()) {
      return next(new AppError('Storage service unavailable', 503));
    }

    // 3. Set Headers
    // We set headers but they are only sent when we write the first byte.
    // This allows us to catch errors on the first chunk download and send a JSON error instead.
    resAny.setHeader('Content-Type', file.mime_type || 'application/octet-stream');
    resAny.setHeader('Content-Disposition', `attachment; filename="${file.name}"`);
    resAny.setHeader('Content-Length', file.size);

    // 4. Stream Chunks in Order
    for (const chunk of chunksRes.rows) {
      try {
        // Fetch chunk from Discord (holds ~25MB in memory max per request)
        const buffer = await discordStorage.downloadChunk(chunk.discord_message_id);
        
        // Write to response stream
        resAny.write(buffer);
      } catch (err) {
        console.error(`Error downloading chunk ${chunk.idx} for file ${id}:`, err);
        
        // If headers haven't been sent yet (failed on first chunk), we can send a proper error response
        if (!resAny.headersSent) {
             return next(new AppError('Failed to retrieve file chunk from storage', 502));
        } else {
             // If streaming started, we can't send a JSON error.
             // We destroy the stream to signal failure to the client (incomplete download).
             resAny.end(); 
             return; 
        }
      }
    }

    // End stream successfully
    resAny.end();

  } catch (err) {
    next(err);
  }
}) as any);

export default router;