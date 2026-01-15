import { Router, Request, Response, NextFunction } from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { v4 as uuidv4 } from 'uuid';
import { query } from '../db';
import { discordStorage } from '../discord/DiscordStorage';
import { CHUNK_SIZE, sha256 } from '../utils/chunking';
import { AppError } from '../utils/AppError';
import { pool } from '../db';
import { config } from '../config/env';
import { enumerateChunks } from '../utils/fileChunkStream';
import { computeFileSignature } from '../utils/signature';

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
  limits: { fileSize: config.maxUploadSizeBytes },
  fileFilter: (_req, file, cb) => {
    if (!file || file.size === 0) {
      cb(new Error('No file uploaded or file is empty'));
    } else {
      cb(null, true);
    }
  },
});

// Multer error handler for file size limits
function handleMulterError(err: any, req: Request, res: Response, next: NextFunction) {
  const reqAny = req as any;
  const requestId = reqAny.id || 'unknown';

  if (err instanceof multer.MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      console.warn(`[Upload:${requestId}] Multer file size limit exceeded`);
      return (res as any).status(413).json({
        success: false,
        error: {
          code: 'FILE_TOO_LARGE',
          message: `File size exceeds maximum allowed size of ${config.maxUploadSizeBytes} bytes`,
          requestId,
        },
      });
    }
    if (err.code === 'LIMIT_UNEXPECTED_FILE') {
      return (res as any).status(400).json({
        success: false,
        error: {
          code: 'INVALID_FILE_FIELD',
          message: 'Unexpected file field in upload',
          requestId,
        },
      });
    }
  }
  next(err);
}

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

router.post('/', upload.single('file') as any, handleMulterError, (async (req: Request, res: Response, next: NextFunction) => {
  const reqAny = req as any;
  const file = reqAny.file;
  const requestId = reqAny.id || 'unknown';

  if (!file) {
    return next(new AppError('No file uploaded', 400, 'NO_FILE'));
  }

  const tempFilePath = file.path;
  const originalName = file.originalname;
  const totalSize = file.size;

  if (totalSize > config.maxUploadSizeBytes) {
    console.warn(`[Upload:${requestId}] File too large: ${totalSize} bytes (max: ${config.maxUploadSizeBytes})`);
    return next(new AppError(
      `File size ${totalSize} bytes exceeds maximum allowed size of ${config.maxUploadSizeBytes} bytes`,
      413,
      'FILE_TOO_LARGE'
    ));
  }

  console.log(`[Upload:${requestId}] Starting: ${originalName} (${totalSize} bytes)`);

  try {
    const dbHealthy = await checkDatabaseHealth();
    if (!dbHealthy) {
      throw new AppError('Database connection unavailable', 503);
    }

    const discordReady = discordStorage.isReady();
    console.log(`[Upload:${requestId}] Discord ready: ${discordReady}`);

    if (!discordReady) {
      throw new AppError('Storage service unavailable. Discord bot not connected.', 503);
    }

    const signature = await computeFileSignature(tempFilePath, originalName, totalSize);
    console.log(`[Upload:${requestId}] Signature: ${signature}`);

    const existingFileRes = await query(
      'SELECT id, status, last_chunk_idx FROM files WHERE signature = $1 LIMIT 1',
      [signature]
    );

    if (existingFileRes.rows.length > 0) {
      const existingFile = existingFileRes.rows[0];

      if (existingFile.status === 'complete') {
        console.log(`[Upload:${requestId}] Already complete: ${originalName}`);
        await cleanupTempFile(tempFilePath, 5000);
        return (res as any).status(201).json({
          success: true,
          fileId: existingFile.id,
          fileName: originalName,
          size: totalSize,
          uploadedAt: new Date().toISOString(),
          resumed: false,
        });
      }

      console.log(`[Upload:${requestId}] Resuming from chunk ${existingFile.last_chunk_idx + 1}`);
      await resumeUpload(existingFile.id, existingFile.last_chunk_idx, tempFilePath, originalName, totalSize, requestId);
      return;
    }

    await startNewUpload(tempFilePath, originalName, totalSize, file.mimetype, signature, requestId);

  } catch (err: any) {
    console.error(`[Upload:${requestId}] Failed:`, err.message);

    if (err instanceof AppError) {
      next(err);
    } else {
      next(new AppError('Upload failed: ' + (err.message || 'Unknown error'), 500));
    }
  } finally {
    await cleanupTempFile(tempFilePath, 5000);
    console.log(`[Upload:${requestId}] Cleanup scheduled`);
  }

  async function startNewUpload(tempPath: string, name: string, size: number, mimeType: string, sig: string, reqId: string): Promise<void> {
    const fileId = uuidv4();

    await query(
      'INSERT INTO files (id, signature, name, size, mime_type, status, last_chunk_idx) VALUES ($1, $2, $3, $4, $5, $6, $7)',
      [fileId, sig, name, size, mimeType, 'uploading', -1]
    );

    let chunksUploaded = 0;

    for await (const [idx, chunkBuf] of enumerateChunks(tempPath, CHUNK_SIZE)) {
      const chunkChecksum = sha256(chunkBuf);

      const result = await discordStorage.uploadChunk(fileId, idx, chunkBuf, name);

      await query(
        'INSERT INTO chunks (id, file_id, idx, size, checksum, discord_message_id) VALUES ($1, $2, $3, $4, $5, $6)',
        [uuidv4(), fileId, idx, chunkBuf.length, chunkChecksum, result.messageId]
      );

      await query('UPDATE files SET last_chunk_idx = $1 WHERE id = $2', [idx, fileId]);

      chunksUploaded++;
      console.log(`[Upload:${reqId}] Chunk ${idx + 1} uploaded`);
    }

    await query('UPDATE files SET status = $1 WHERE id = $2', ['complete', fileId]);
    console.log(`[Upload:${reqId}] Complete: ${name} (${chunksUploaded} chunks)`);

    (res as any).status(201).json({
      success: true,
      fileId,
      fileName: name,
      size,
      chunks: chunksUploaded,
      uploadedAt: new Date().toISOString(),
      resumed: false,
    });
  }

  async function resumeUpload(fileId: string, lastChunkIdx: number, tempPath: string, name: string, size: number, reqId: string): Promise<void> {
    const startIndex = lastChunkIdx + 1;
    let chunksUploaded = 0;

    for await (const [idx, chunkBuf] of enumerateChunks(tempPath, CHUNK_SIZE, startIndex)) {
      const chunkChecksum = sha256(chunkBuf);

      try {
        const result = await discordStorage.uploadChunk(fileId, idx, chunkBuf, name);

        await query(
          'INSERT INTO chunks (id, file_id, idx, size, checksum, discord_message_id) VALUES ($1, $2, $3, $4, $5, $6)',
          [uuidv4(), fileId, idx, chunkBuf.length, chunkChecksum, result.messageId]
        );

        await query('UPDATE files SET last_chunk_idx = $1 WHERE id = $2', [idx, fileId]);
        chunksUploaded++;
        console.log(`[Upload:${reqId}] Chunk ${idx + 1} uploaded (resume)`);
      } catch (err: any) {
        if (err.code === '23505') {
          console.log(`[Upload:${reqId}] Chunk ${idx} exists, skipping`);
          continue;
        }
        throw err;
      }
    }

    await query('UPDATE files SET status = $1 WHERE id = $2', ['complete', fileId]);
    console.log(`[Upload:${reqId}] Resume complete: ${name} (${chunksUploaded} new chunks)`);

    (res as any).status(201).json({
      success: true,
      fileId,
      fileName: name,
      size,
      chunks: chunksUploaded,
      uploadedAt: new Date().toISOString(),
      resumed: true,
      fromChunk: startIndex,
    });
  }
}) as any);

export default router;
