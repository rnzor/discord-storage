import request from 'supertest';
import app from '../src/app';
import { query } from '../src/db';
import { discordStorage } from '../src/discord/DiscordStorage';

jest.mock('../src/db', () => ({
  query: jest.fn(),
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

describe('Download Routes', () => {
  const validUuid = '550e8400-e29b-41d4-a716-446655440000';

  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('GET /api/v1/files/:id/download', () => {
    it('should stream file for download', async () => {
      const mockFile = {
        id: validUuid,
        name: 'large-file.zip',
        size: '10485760', // 10MB
        mime_type: 'application/zip',
        status: 'complete',
      };

      const mockChunks = [
        { idx: 0, discord_message_id: 'msg-1', size: '5242880' },
        { idx: 1, discord_message_id: 'msg-2', size: '5242880' },
      ];

      (query as jest.Mock).mockImplementation((text: string) => {
        if (text.includes('SELECT * FROM files')) {
          return Promise.resolve({ rows: [mockFile] });
        }
        if (text.includes('SELECT * FROM chunks')) {
          return Promise.resolve({ rows: mockChunks });
        }
        return Promise.resolve({ rows: [] });
      });

      (discordStorage.isReady as jest.Mock).mockReturnValue(true);
      (discordStorage.downloadChunk as jest.Mock).mockResolvedValue(Buffer.from('chunk-content'));

      const res = await request(app)
        .get(`/api/v1/files/${validUuid}/download`)
        .buffer(true)
        .parse((res, callback) => {
          const data: Buffer[] = [];
          res.on('data', (chunk) => data.push(chunk));
          res.on('end', () => callback(null, Buffer.concat(data)));
        });

      expect(res.status).toBe(200);
      expect(res.headers['content-type']).toContain('application/zip');
      expect(res.headers['content-disposition']).toContain('attachment');
      expect(res.headers['content-length']).toBe('10485760');
      expect(discordStorage.downloadChunk).toHaveBeenCalledTimes(2);
    });

    it('should return 404 for non-existent file', async () => {
      (query as jest.Mock).mockResolvedValue({ rows: [] });

      const res = await request(app).get(`/api/v1/files/${validUuid}/download`);

      expect(res.status).toBe(404);
      expect(res.body.error.message).toBe('File not found');
    });

    it('should return 404 when file has no chunks', async () => {
      const mockFile = {
        id: validUuid,
        name: 'orphan.txt',
        size: '1024',
        mime_type: 'text/plain',
        status: 'complete',
      };

      (query as jest.Mock).mockImplementation((text: string) => {
        if (text.includes('SELECT * FROM files')) {
          return Promise.resolve({ rows: [mockFile] });
        }
        return Promise.resolve({ rows: [] });
      });

      const res = await request(app).get(`/api/v1/files/${validUuid}/download`);

      expect(res.status).toBe(404);
      expect(res.body.error.message).toBe('File content not found');
    });

    it('should return 503 when Discord unavailable', async () => {
      const mockFile = {
        id: validUuid,
        name: 'test.txt',
        size: '1024',
        mime_type: 'text/plain',
        status: 'complete',
      };

      const mockChunks = [
        { idx: 0, discord_message_id: 'msg-123', size: '1024' },
      ];

      (query as jest.Mock).mockImplementation((text: string) => {
        if (text.includes('SELECT * FROM files')) {
          return Promise.resolve({ rows: [mockFile] });
        }
        return Promise.resolve({ rows: mockChunks });
      });

      (discordStorage.isReady as jest.Mock).mockReturnValue(false);

      const res = await request(app).get(`/api/v1/files/${validUuid}/download`);

      expect(res.status).toBe(503);
      expect(res.body.error.message).toContain('unavailable');
    });

    it('should return 410 for deleted file', async () => {
      const mockFile = {
        id: validUuid,
        name: 'deleted.txt',
        size: '1024',
        mime_type: 'text/plain',
        status: 'deleted',
      };

      (query as jest.Mock).mockResolvedValue({ rows: [mockFile] });

      const res = await request(app).get(`/api/v1/files/${validUuid}/download`);

      expect(res.status).toBe(404);
    });

    it('should handle Discord download errors gracefully', async () => {
      const mockFile = {
        id: validUuid,
        name: 'problematic.txt',
        size: '1024',
        mime_type: 'text/plain',
        status: 'complete',
      };

      const mockChunks = [
        { idx: 0, discord_message_id: 'msg-fail', size: '1024' },
      ];

      (query as jest.Mock).mockImplementation((text: string) => {
        if (text.includes('SELECT * FROM files')) {
          return Promise.resolve({ rows: [mockFile] });
        }
        return Promise.resolve({ rows: mockChunks });
      });

      (discordStorage.isReady as jest.Mock).mockReturnValue(true);
      (discordStorage.downloadChunk as jest.Mock).mockRejectedValue(new Error('Discord API error'));

      const res = await request(app).get(`/api/v1/files/${validUuid}/download`);

      expect(res.status).toBe(502);
      expect(res.body.error.message).toContain('Failed to retrieve file chunk');
    });

    it('should reject invalid UUID', async () => {
      const res = await request(app).get('/api/v1/files/not-a-uuid/download');

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });
  });
});
