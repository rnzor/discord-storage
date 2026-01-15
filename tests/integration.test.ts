/// <reference types="jest" />
import request from 'supertest';
import app from '../src/app';
import { query } from '../src/db';
import { discordStorage } from '../src/discord/DiscordStorage';

// Mock dependencies
jest.mock('../src/db', () => ({
  query: jest.fn(),
  tx: jest.fn((cb) => cb({ query: jest.fn() })), // Simple mock for tx
  close: jest.fn(),
}));

jest.mock('../src/discord/DiscordStorage', () => ({
  discordStorage: {
    init: jest.fn(),
    isReady: jest.fn(),
    uploadChunk: jest.fn(),
    downloadChunk: jest.fn(),
  },
}));

describe('Discord Storage API Integration Tests', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('GET /api/v1/health', () => {
    it('should return 200 and status healthy', async () => {
      const res = await request(app).get('/api/v1/health');
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.status).toBe('healthy');
    });
  });

  describe('GET /api/v1/files', () => {
    it('should return a list of files', async () => {
      // Mock DB response
      const mockFiles = [
        {
          id: 'file-1',
          name: 'test.txt',
          size: '1024',
          mime_type: 'text/plain',
          created_at: new Date().toISOString(),
          status: 'complete',
          chunk_count: 1,
          count: '1' // for total count query
        },
      ];

      // Mock query implementation to handle different queries
      (query as jest.Mock).mockImplementation((text: string) => {
        if (text.includes('SELECT COUNT(*)')) {
          return Promise.resolve({ rows: [{ count: '1' }] });
        }
        if (text.includes('SELECT')) {
          return Promise.resolve({ rows: mockFiles });
        }
        return Promise.resolve({ rows: [] });
      });

      const res = await request(app).get('/api/v1/files');

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.files).toHaveLength(1);
      expect(res.body.files[0].name).toBe('test.txt');
    });
  });

  describe('POST /api/v1/upload', () => {
    it('should upload a file, chunk it, send to Discord, and store in DB', async () => {
      // Setup Mocks
      (discordStorage.isReady as jest.Mock).mockReturnValue(true);
      
      (discordStorage.uploadChunk as jest.Mock).mockResolvedValue({
        messageId: 'discord-msg-123',
        attachmentUrl: 'https://cdn.discordapp.com/attachments/123/456/file.bin',
        checksum: 'mock-checksum',
        size: 100,
      });

      (query as jest.Mock).mockResolvedValue({ rows: [], rowCount: 1 });

      const fileContent = Buffer.from('Hello Discord Storage!');
      const fileName = 'hello.txt';

      const res = await request(app)
        .post('/api/v1/upload')
        .attach('file', fileContent, fileName);

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.fileName).toBe(fileName);
      expect(res.body.fileId).toBeDefined();

      // Verify DB Interactions
      // 1. Initial Insert into files (status=uploading)
      expect(query).toHaveBeenCalledWith(
        expect.stringMatching(/INSERT INTO files.*status.*uploading/),
        expect.arrayContaining([fileName, fileContent.length, 'text/plain'])
      );

      // 2. Insert into chunks
      expect(query).toHaveBeenCalledWith(
        expect.stringMatching(/INSERT INTO chunks/),
        expect.arrayContaining(['discord-msg-123', 'https://cdn.discordapp.com/attachments/123/456/file.bin'])
      );

      // 3. Final Update files (status=complete)
      expect(query).toHaveBeenCalledWith(
        expect.stringMatching(/UPDATE files SET status/),
        expect.arrayContaining(['complete'])
      );

      // Verify Discord Interaction
      expect(discordStorage.uploadChunk).toHaveBeenCalledTimes(1); // 1 chunk for small file
    });

    it('should return 400 if no file is uploaded', async () => {
      const res = await request(app)
        .post('/api/v1/upload')
        .send({});

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('NO_FILE');
    });

    it('should return 413 if file exceeds max upload size', async () => {
      // Temporarily override the maxUploadSizeBytes config
      const originalMaxSize = (await import('../src/config/env')).config.maxUploadSizeBytes;
      (await import('../src/config/env')).config.maxUploadSizeBytes = 10 * 1024; // 10KB limit for testing

      const largeContent = Buffer.alloc(15 * 1024, 'X'); // 15KB - larger than 10KB limit

      const res = await request(app)
        .post('/api/v1/upload')
        .attach('file', largeContent, 'large-file.bin');

      // Restore original config
      (await import('../src/config/env')).config.maxUploadSizeBytes = originalMaxSize;

      expect(res.status).toBe(413);
      expect(res.body.error.code).toBe('FILE_TOO_LARGE');
      expect(res.body.error.message).toContain('exceeds maximum allowed size');
      expect(res.body.error.requestId).toBeDefined();
    });

    it('should return 503 if Discord service is not ready', async () => {
      (discordStorage.isReady as jest.Mock).mockReturnValue(false);

      const res = await request(app)
        .post('/api/v1/upload')
        .attach('file', Buffer.from('test'), 'test.txt');

      expect(res.status).toBe(503);
      expect(res.body.error.message).toContain('unavailable');
    });
  });
});