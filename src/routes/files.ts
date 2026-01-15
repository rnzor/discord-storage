import { Router, Request, Response, NextFunction } from 'express';
import { v4 as uuidv4 } from 'uuid';
import Joi from 'joi';
import crypto from 'crypto';
import { query, tx } from '../db';
import { discordStorage } from '../discord/DiscordStorage';
import { AppError } from '../utils/AppError';
import { config } from '../config/env';

const router = Router();

// GET / - List files
router.get('/', (async (req: Request, res: Response, next: NextFunction) => {
  try {
    const reqAny = req as any;
    const { skip = '0', limit = '50', sort = '-created_at' } = reqAny.query;
    
    const offset = parseInt(skip as string, 10) || 0;
    const limitNum = parseInt(limit as string, 10) || 50;

    // Sort validation
    let orderBy = 'created_at DESC';
    switch (sort) {
      case 'created_at': orderBy = 'created_at ASC'; break;
      case '-created_at': orderBy = 'created_at DESC'; break;
      case 'size': orderBy = 'size ASC'; break;
      case '-size': orderBy = 'size DESC'; break;
      default: orderBy = 'created_at DESC'; break;
    }

    // Get total count (exclude deleted)
    const countRes = await query("SELECT COUNT(*) FROM files WHERE status != 'deleted'");
    const total = parseInt(countRes.rows[0].count, 10);

    // Get files (exclude deleted)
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
router.get('/:id', (async (req: Request, res: Response, next: NextFunction) => {
  try {
    const reqAny = req as any;
    const { id } = reqAny.params;

    const fileRes = await query("SELECT * FROM files WHERE id = $1 AND status != 'deleted'", [id]);
    
    if (fileRes.rows.length === 0) {
      return next(new AppError('File not found', 404));
    }

    const f = fileRes.rows[0];

    // Get chunks metadata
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

// POST /:id/delete - Delete File (Soft Delete + Async cleanup)
router.post('/:id/delete', (async (req: Request, res: Response, next: NextFunction) => {
  try {
    const reqAny = req as any;
    const { id } = reqAny.params;
    
    let discordMessageIds: string[] = [];

    // Transaction: Verify file exists and Mark as deleted
    await tx(async (client) => {
       const fileRes = await client.query("SELECT id FROM files WHERE id = $1 AND status != 'deleted' FOR UPDATE", [id]);
       if (fileRes.rows.length === 0) {
           throw new AppError('File not found', 404);
       }

       // Fetch chunks
       const chunksRes = await client.query('SELECT discord_message_id FROM chunks WHERE file_id = $1', [id]);
       discordMessageIds = chunksRes.rows.map(r => r.discord_message_id);

       // Mark as deleted
       await client.query("UPDATE files SET status = 'deleted' WHERE id = $1", [id]);
    });

    // Async delete from Discord (Best effort)
    if (discordStorage.isReady() && discordMessageIds.length > 0) {
      Promise.allSettled(discordMessageIds.map(msgId => discordStorage.deleteChunk(msgId)))
        .then(results => {
           const failed = results.filter(r => r.status === 'rejected');
           if (failed.length > 0) {
              console.warn(`Failed to delete ${failed.length} chunks for file ${id} from Discord.`);
           }
        });
    }

    (res as any).json({ success: true, message: "File deleted successfully" });
  } catch (err) {
    next(err);
  }
}) as any);

// POST /:id/share - Create Share Link
router.post('/:id/share', (async (req: Request, res: Response, next: NextFunction) => {
  try {
    const reqAny = req as any;
    const { id } = reqAny.params;
    
    // Validate Body
    const schema = Joi.object({
      expiresIn: Joi.number().integer().min(0).allow(null).default(7), // Days, 0 = no expiry
      maxDownloads: Joi.number().integer().min(0).allow(null).default(0) // 0 = unlimited
    });
    
    const { error, value } = schema.validate(reqAny.body);
    if (error) return next(new AppError(error.details[0].message, 400));
    
    const { expiresIn, maxDownloads } = value;
    
    // Check if file exists
    const fileRes = await query("SELECT id FROM files WHERE id = $1 AND status != 'deleted'", [id]);
    if (fileRes.rows.length === 0) return next(new AppError('File not found', 404));

    // Generate secure token (32 chars)
    const token = crypto.randomBytes(16).toString('hex');
    
    let expiresAt = null;
    if (expiresIn > 0) {
      const date = new Date();
      date.setDate(date.getDate() + expiresIn);
      expiresAt = date.toISOString();
    }

    await query(
      'INSERT INTO shares (token, file_id, expires_at, max_downloads) VALUES ($1, $2, $3, $4)',
      [token, id, expiresAt, maxDownloads]
    );

    const link = `${config.frontendUrl}/#/share/${token}`;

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