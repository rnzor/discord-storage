import { Router, Request, Response, NextFunction } from 'express';
import multer from 'multer';
import { v4 as uuidv4 } from 'uuid';
import { query } from '../db';
import { discordStorage } from '../discord/DiscordStorage';
import { chunkBuffer, sha256 } from '../utils/chunking';
import { AppError } from '../utils/AppError';
import { pool } from '../db';

const router = Router();
const upload = multer({ 
  storage: multer.memoryStorage(),
  limits: { fileSize: 100 * 1024 * 1024 } // 100MB limit per file
});

// Health check helper
async function checkDatabaseHealth(): Promise<boolean> {
  try {
    await pool.query('SELECT 1');
    return true;
  } catch (e) {
    return false;
  }
}

// Fix: Cast handler to any to avoid overload mismatch, and cast req/res to any inside for proper property access
router.post('/', upload.single('file') as any, (async (req: Request, res: Response, next: NextFunction) => {
  const reqAny = req as any;
  if (!reqAny.file) {
    return next(new AppError('No file uploaded', 400));
  }

  const file = reqAny.file;
  
  if (file.size === 0) {
    return next(new AppError('File is empty', 400));
  }

  const fileId = uuidv4();
  const totalSize = file.size;
  const fileName = file.originalname;
  const mimeType = file.mimetype;

  console.log(`[Upload] Starting upload: ${fileName} (${totalSize} bytes)`);

  try {
    // Check database health first
    const dbHealthy = await checkDatabaseHealth();
    if (!dbHealthy) {
      throw new AppError('Database connection unavailable', 503);
    }

    // Check Discord availability
    const isReady = discordStorage.isReady();
    console.log(`[Upload] Discord ready: ${isReady}`);
    
    if (!isReady) {
      throw new AppError('Storage service unavailable. Discord bot not connected.', 503);
    }

    // 1. Initialize File Record
    await query(
      'INSERT INTO files (id, name, size, mime_type, status) VALUES ($1, $2, $3, $4, $5)',
      [fileId, fileName, totalSize, mimeType, 'uploading']
    );

    // 2. Chunk processing
    const chunks = chunkBuffer(file.buffer);
    console.log(`[Upload] Split into ${chunks.length} chunks (${chunks.length > 1 ? 'each ~5MB' : 'small file'})`);
    
    // Upload chunks sequentially to maintain order and respect rate limits in DiscordStorageService
    for (let i = 0; i < chunks.length; i++) {
      const chunkBuf = chunks[i];
      const chunkChecksum = sha256(chunkBuf);

      // Upload to Discord
      // Note: We're passing chunkChecksum calculated here to store it, 
      // though DiscordStorageService calculates md5 internally for the message metadata.
      const result = await discordStorage.uploadChunk(fileId, i, chunkBuf, fileName);

      // Insert chunk record
      await query(
        'INSERT INTO chunks (id, file_id, idx, size, checksum, discord_message_id) VALUES ($1, $2, $3, $4, $5, $6)',
        [uuidv4(), fileId, i, chunkBuf.length, chunkChecksum, result.messageId]
      );
      
      console.log(`[Upload] Chunk ${i + 1}/${chunks.length} uploaded`);
    }

    // 3. Update File Status
    await query('UPDATE files SET status = $1 WHERE id = $2', ['complete', fileId]);

    console.log(`[Upload] Complete: ${fileName}`);

    (res as any).status(201).json({
      success: true,
      fileId,
      fileName,
      size: totalSize,
      uploadedAt: new Date().toISOString()
    });

  } catch (err: any) {
    console.error('[Upload] Process failed:', err);
    console.error('[Upload] Stack:', err.stack);
    
    // Best effort to mark file as failed
    if (fileId) {
      try {
        await query('UPDATE files SET status = $1 WHERE id = $2', ['failed', fileId]);
      } catch (dbErr) {
        console.error('Failed to update file status to failed', dbErr);
      }
    }

    if (err instanceof AppError) {
      next(err);
    } else {
      next(new AppError('Upload failed: ' + (err.message || 'Unknown error'), 500));
    }
  }
}) as any);

export default router;