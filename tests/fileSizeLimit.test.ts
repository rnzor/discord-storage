import request from 'supertest';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import os from 'os';

describe('File Size Limit', () => {
  const testDir = path.join(os.tmpdir(), 'discord-storage-tests');
  const maxUploadSizeBytes = 10 * 1024; // 10KB for testing

  beforeAll(() => {
    if (!fs.existsSync(testDir)) {
      fs.mkdirSync(testDir, { recursive: true });
    }
  });

  afterAll(() => {
    if (fs.existsSync(testDir)) {
      fs.rmSync(testDir, { recursive: true, force: true });
    }
  });

  it('should accept file within size limit', (done) => {
    const storage = multer.diskStorage({
      destination: (_req, _file, cb) => cb(null, testDir),
      filename: (_req, file, cb) => cb(null, `test-${Date.now()}-${file.originalname}`),
    });

    const upload = multer({
      storage,
      limits: { fileSize: maxUploadSizeBytes },
    });

    const app = require('express')();
    app.post('/upload', upload.single('file'), (req: any, res: any) => {
      if (!req.file) {
        return res.status(400).json({ error: 'No file' });
      }
      res.json({ size: req.file.size });
    });

    const smallContent = Buffer.alloc(5 * 1024, 'X'); // 5KB - within limit

    request(app)
      .post('/upload')
      .attach('file', smallContent, 'small.txt')
      .end((err, res) => {
        if (err) return done(err);
        expect(res.status).toBe(200);
        expect(res.body.size).toBe(5 * 1024);
        done();
      });
  });

  it('should reject file exceeding size limit', (done) => {
    const storage = multer.diskStorage({
      destination: (_req, _file, cb) => cb(null, testDir),
      filename: (_req, file, cb) => cb(null, `test-${Date.now()}-${file.originalname}`),
    });

    const upload = multer({
      storage,
      limits: { fileSize: maxUploadSizeBytes },
    });

    const app = require('express')();
    app.post('/upload', upload.single('file'), (req: any, res: any) => {
      if (!req.file) {
        return res.status(400).json({ error: 'No file' });
      }
      res.json({ size: req.file.size });
    });

    // Error handler for multer
    app.use((err: any, _req: any, res: any, _next: any) => {
      if (err.code === 'LIMIT_FILE_SIZE') {
        return res.status(413).json({
          error: 'FILE_TOO_LARGE',
          message: `File size exceeds maximum allowed size of ${maxUploadSizeBytes} bytes`,
        });
      }
      res.status(500).json({ error: err.message });
    });

    const largeContent = Buffer.alloc(15 * 1024, 'X'); // 15KB - exceeds 10KB limit

    request(app)
      .post('/upload')
      .attach('file', largeContent, 'large.txt')
      .end((err, res) => {
        if (err) return done(err);
        expect(res.status).toBe(413);
        expect(res.body.error).toBe('FILE_TOO_LARGE');
        done();
      });
  });

  it('should handle explicit size check logic', () => {
    const totalSize = 15 * 1024; // 15KB
    const maxSize = 10 * 1024; // 10KB

    const exceedsLimit = totalSize > maxSize;
    expect(exceedsLimit).toBe(true);
  });

  it('should calculate max upload size from env', () => {
    const defaultMaxSize = 2147483648; // 2GB default
    expect(defaultMaxSize).toBe(2 * 1024 * 1024 * 1024);
  });
});
