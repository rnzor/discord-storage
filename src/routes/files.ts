import { Router, Request, Response, NextFunction } from 'express';
import Joi from 'joi';
import { query, tx } from '../db';
import { discordStorage } from '../discord/DiscordStorage';
import { AppError } from '../utils/AppError';
import { config } from '../config/env';
import { validate, schemas } from '../middleware/validate';

const router = Router();

const paginationQuery = validate({
  query: schemas.pagination,
});

const fileIdParam = validate({
  params: Joi.object({ id: schemas.uuid }),
});

const deleteParam = validate({
  params: Joi.object({ id: schemas.uuid }),
});

const shareParam = validate({
  params: Joi.object({ id: schemas.uuid }),
});

const shareBody = validate({
  body: schemas.share,
});

// GET / - List files
router.get('/', paginationQuery, (async (req: Request, res: Response, next: NextFunction) => {
  try {
    const reqAny = req as any;
    const { skip, limit, sort } = reqAny.query;
    const requestId = reqAny.id || 'unknown';

    const offset = parseInt(skip as string, 10) || 0;
    const limitNum = Math.min(parseInt(limit as string, 10) || 50, 200);

    let orderBy = 'created_at DESC';
    switch (sort) {
      case 'created_at': orderBy = 'created_at ASC'; break;
      case '-created_at': orderBy = 'created_at DESC'; break;
      case 'uploaded_at': orderBy = 'created_at ASC'; break;
      case '-uploaded_at': orderBy = 'created_at DESC'; break;
      case 'size': orderBy = 'size ASC'; break;
      case '-size': orderBy = 'size DESC'; break;
    }

    const countRes = await query("SELECT COUNT(*) FROM files WHERE status != 'deleted'");
    const total = parseInt(countRes.rows[0].count, 10);

    const filesRes = await query(`
      SELECT
        f.id, f.name, f.size, f.mime_type, f.created_at, f.status,
        (SELECT COUNT(*) FROM chunks c WHERE c.file_id = f.id)::int as chunk_count
      FROM files f
      WHERE f.status != 'deleted'
      ORDER BY ${orderBy}
      LIMIT $1 OFFSET $2
    `, [limitNum, offset]);

    const files = filesRes.rows.map(f => ({
      id: f.id,
      name: f.name,
      size: parseInt(f.size),
      mimeType: f.mime_type,
      uploadedAt: f.created_at,
      status: f.status,
      chunks: f.chunk_count || 0
    }));

    (res as any).json({
      success: true,
      files,
      total,
      hasMore: offset + files.length < total
    });
  } catch (err) {
    next(err);
  }
}) as any);

// GET /:id - File Detail
router.get('/:id', fileIdParam, (async (req: Request, res: Response, next: NextFunction) => {
  try {
    const reqAny = req as any;
    const { id } = reqAny.params;

    const fileRes = await query("SELECT * FROM files WHERE id = $1 AND status != 'deleted'", [id]);

    if (fileRes.rows.length === 0) {
      return next(new AppError('File not found', 404));
    }

    const f = fileRes.rows[0];

    const chunksRes = await query(
      'SELECT idx, size, checksum FROM chunks WHERE file_id = $1 ORDER BY idx ASC',
      [id]
    );

    const chunks = chunksRes.rows.map(c => ({
      index: c.idx,
      size: parseInt(c.size),
      checksum: c.checksum
    }));

    (res as any).json({
      success: true,
      file: {
        id: f.id,
        name: f.name,
        size: parseInt(f.size),
        mimeType: f.mime_type,
        uploadedAt: f.created_at,
        status: f.status,
        chunks
      }
    });
  } catch (err) {
    next(err);
  }
}) as any);

// POST /:id/delete - Delete File
router.post('/:id/delete', deleteParam, (async (req: Request, res: Response, next: NextFunction) => {
  try {
    const reqAny = req as any;
    const { id } = reqAny.params;
    const requestId = reqAny.id || 'unknown';

    let discordMessageIds: string[] = [];

    await tx(async (client) => {
      const fileRes = await client.query("SELECT id FROM files WHERE id = $1 AND status != 'deleted' FOR UPDATE", [id]);
      if (fileRes.rows.length === 0) {
        throw new AppError('File not found', 404);
      }

      const chunksRes = await client.query('SELECT discord_message_id FROM chunks WHERE file_id = $1', [id]);
      discordMessageIds = chunksRes.rows.map(r => r.discord_message_id);

      await client.query("UPDATE files SET status = 'deleted' WHERE id = $1", [id]);
    });

    if (discordStorage.isReady() && discordMessageIds.length > 0) {
      Promise.allSettled(discordMessageIds.map(msgId => discordStorage.deleteChunk(msgId)))
        .then(results => {
          const failed = results.filter(r => r.status === 'rejected');
          if (failed.length > 0) {
            console.warn(`[Files:${requestId}] Failed to delete ${failed.length} chunks`);
          }
        });
    }

    (res as any).json({ success: true, message: "File deleted successfully" });
  } catch (err) {
    next(err);
  }
}) as any);

// POST /:id/share - Create Share Link
router.post('/:id/share', shareParam, shareBody, (async (req: Request, res: Response, next: NextFunction) => {
  try {
    const reqAny = req as any;
    const { id } = reqAny.params;
    const requestId = reqAny.id || 'unknown';
    const { expiresIn, maxDownloads } = reqAny.body || {};

    const fileRes = await query("SELECT id FROM files WHERE id = $1 AND status != 'deleted'", [id]);
    if (fileRes.rows.length === 0) return next(new AppError('File not found', 404));

    const crypto = await import('crypto');
    const token = crypto.randomBytes(16).toString('hex');

    let expiresAt = null;
    if (expiresIn && expiresIn > 0) {
      const date = new Date();
      date.setDate(date.getDate() + expiresIn);
      expiresAt = date.toISOString();
    }

    await query(
      'INSERT INTO shares (token, file_id, expires_at, max_downloads) VALUES ($1, $2, $3, $4)',
      [token, id, expiresAt, maxDownloads || 0]
    );

    const link = `${config.frontendUrl}/#/share/${token}`;

    console.log(`[Files:${requestId}] Share link created for ${id}`);

    (res as any).json({
      success: true,
      token,
      link,
      expiresAt
    });
  } catch (err) {
    next(err);
  }
}) as any);

export default router;
