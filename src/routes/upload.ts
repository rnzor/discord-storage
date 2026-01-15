import { Router, Request, Response, NextFunction } from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { v4 as uuidv4 } from 'uuid';
import { query } from '../db';
import { discordStorage } from '../discord/DiscordStorage';
import { chunkBuffer, sha256 } from '../utils/chunking';
import { AppError } from '../utils/AppError';
import { pool } from '../db';
import { config } from '../config/env';
import { readFileChunks } from '../utils/fileChunkStream';

const router = Router();

const STORAGE_DIR = config.tempUploadDir;

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    cb(null, STORAGE_DIR);
  },
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname);
    const baseName = path.basename(file.originalname, ext);
    const safeBaseName = baseName.replace(/[^a-zA-Z0-9_-]/g, '_').substring(0, 50);
    const uniqueName = `${uuidv4()}_${safeBaseName}${ext}`;
    cb(null, uniqueName);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 100 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (!file || file.size === 0) {
      cb(new Error('No file uploaded or file is empty'));
    } else {
      cb(null, true);
    }
  },
});

async function checkDatabaseHealth(): Promise<boolean> {
  try {
    await pool.query('SELECT 1');
    return true;
  } catch {
    return false;
  }
}

async function cleanupTempFile(filePath: string, delayMs: number = 0): Promise<void> {
  if (delayMs > 0) {
    await new Promise(resolve => setTimeout(resolve, delayMs));
  }
  try {
    if (filePath && fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }
  } catch (err) {
    console.error(`[Upload] Failed to cleanup temp file ${filePath}:`, err);
  }
}

async function uploadChunkWithRetry(
  fileId: string,
  chunkIndex: number,
  buffer: Buffer,
  originalFileName: string,
  maxRetries: number = 3
): Promise<{ messageId: string; attachmentUrl: string; checksum: string }> {
  const delays = [1000, 3000, 10000];

  for (let attempt = 0; attempt < maxRetries; attempt++) {
    try {
      const result = await discordStorage.uploadChunk(fileId, chunkIndex, buffer, originalFileName);
      return result;
    } catch (err) {
      const isLastAttempt = attempt === maxRetries - 1;
      if (isLastAttempt) {
        throw err;
      }
      console.warn(`[Upload] Chunk ${chunkIndex} upload attempt ${attempt + 1} failed, retrying in ${delays[attempt]}ms...`);
      await new Promise(resolve => setTimeout(resolve, delays[attempt]));
    }
  }
  throw new Error('Max retries exceeded');
}

router.post('/', upload.single('file') as any, (async (req: Request, res: Response, next: NextFunction) => {
  const reqAny = req as any;
  const file = reqAny.file;

  if (!file) {
    return next(new AppError('No file uploaded', 400));
  }

  const tempFilePath = file.path;
  const originalName = file.originalname;
  const totalSize = file.size;

  const fileId = uuidv4();
  let fileStatus = 'uploading';

  console.log(`[Upload] Starting upload: ${originalName} (${totalSize} bytes) - temp: ${path.basename(tempFilePath)}`);

  try {
    const dbHealthy = await checkDatabaseHealth();
    if (!dbHealthy) {
      throw new AppError('Database connection unavailable', 503);
    }

    const discordReady = discordStorage.isReady();
    console.log(`[Upload] Discord ready: ${discordReady}`);

    if (!discordReady) {
      throw new AppError('Storage service unavailable. Discord bot not connected.', 503);
    }

    await query(
      'INSERT INTO files (id, name, size, mime_type, status) VALUES ($1, $2, $3, $4, $5)',
      [fileId, originalName, totalSize, file.mimetype, 'uploading']
    );

    const chunks = chunkBuffer(fs.readFileSync(tempFilePath));
    console.log(`[Upload] Split into ${chunks.length} chunks`);

    let chunksUploaded = 0;
    for (let i = 0; i < chunks.length; i++) {
      const chunkBuf = chunks[i];
      const chunkChecksum = sha256(chunkBuf);

      const result = await uploadChunkWithRetry(fileId, i, chunkBuf, originalName);

      await query(
        'INSERT INTO chunks (id, file_id, idx, size, checksum, discord_message_id) VALUES ($1, $2, $3, $4, $5, $6)',
        [uuidv4(), fileId, i, chunkBuf.length, chunkChecksum, result.messageId]
      );

      chunksUploaded++;
      console.log(`[Upload] Chunk ${i + 1}/${chunks.length} uploaded`);
    }

    await query('UPDATE files SET status = $1 WHERE id = $2', ['complete', fileId]);
    console.log(`[Upload] Complete: ${originalName}`);

    (res as any).status(201).json({
      success: true,
      fileId,
      fileName: originalName,
      size: totalSize,
      uploadedAt: new Date().toISOString(),
    });

  } catch (err: any) {
    console.error('[Upload] Process failed:', err);
    fileStatus = 'failed';

    if (err instanceof AppError) {
      next(err);
    } else {
      next(new AppError('Upload failed: ' + (err.message || 'Unknown error'), 500));
    }
  } finally {
    if (fileId) {
      try {
        await query('UPDATE files SET status = $1 WHERE id = $2', [fileStatus, fileId]);
      } catch (dbErr) {
        console.error('Failed to update file status:', dbErr);
      }
    }

    await cleanupTempFile(tempFilePath, 5000);
    console.log(`[Upload] Cleanup scheduled for temp file`);
  }
}) as any);

export default router;
