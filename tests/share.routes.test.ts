import request from 'supertest';
import app from '../src/app';
import { query } from '../src/db';
import { discordStorage } from '../src/discord/DiscordStorage';

jest.mock('../src/db', () => ({
  query: jest.fn(),
  tx: jest.fn((cb) => cb({ query: jest.fn() })),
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

describe('Share Routes', () => {
  const validToken = 'a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4';
  const validUuid = '550e8400-e29b-41d4-a716-446655440000';

  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('GET /api/v1/share/:token', () => {
    it('should return share metadata', async () => {
      const mockShare = {
        file_id: validUuid,
        name: 'shared-file.txt',
        size: '1024',
        mime_type: 'text/plain',
        uploaded_at: new Date(),
        expires_at: null,
        status: 'complete',
        download_count: 0,
        max_downloads: 0,
      };

      (query as jest.Mock).mockResolvedValue({ rows: [mockShare] });

      const res = await request(app).get(`/api/v1/share/${validToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.file.name).toBe('shared-file.txt');
      expect(res.body.file.size).toBe(1024);
      expect(res.body.file.expiresAt).toBeNull();
    });

    it('should return 404 for non-existent token (valid format)', async () => {
      const res = await request(app).get('/api/v1/share/a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4');

      expect(res.status).toBe(404);
      expect(res.body.error.message).toBe('Share link invalid');
    });

    it('should return 410 for expired share', async () => {
      const mockShare = {
        file_id: validUuid,
        name: 'expired-file.txt',
        size: '1024',
        mime_type: 'text/plain',
        uploaded_at: new Date(),
        expires_at: new Date(Date.now() - 86400000).toISOString(), // yesterday
        status: 'complete',
        download_count: 0,
        max_downloads: 0,
      };

      (query as jest.Mock).mockResolvedValue({ rows: [mockShare] });

      const res = await request(app).get(`/api/v1/share/${validToken}`);

      expect(res.status).toBe(410);
      expect(res.body.error.message).toBe('Share link expired');
    });

    it('should return 410 when max downloads reached', async () => {
      const mockShare = {
        file_id: validUuid,
        name: 'limited-file.txt',
        size: '1024',
        mime_type: 'text/plain',
        uploaded_at: new Date(),
        expires_at: null,
        status: 'complete',
        download_count: 5,
        max_downloads: 5,
      };

      (query as jest.Mock).mockResolvedValue({ rows: [mockShare] });

      const res = await request(app).get(`/api/v1/share/${validToken}`);

      expect(res.status).toBe(410);
      expect(res.body.error.message).toBe('Max downloads reached');
    });

    it('should return 410 for deleted file', async () => {
      const mockShare = {
        file_id: validUuid,
        name: 'deleted-file.txt',
        size: '1024',
        mime_type: 'text/plain',
        uploaded_at: new Date(),
        expires_at: null,
        status: 'deleted',
        download_count: 0,
        max_downloads: 0,
      };

      (query as jest.Mock).mockResolvedValue({ rows: [mockShare] });

      const res = await request(app).get(`/api/v1/share/${validToken}`);

      expect(res.status).toBe(410);
      expect(res.body.error.message).toBe('File has been deleted');
    });

    it('should reject invalid token format', async () => {
      const res = await request(app).get('/api/v1/share/short');

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });
  });

  describe('GET /api/v1/share/:token/download', () => {
    it('should stream shared file', async () => {
      const mockShare = {
        file_id: validUuid,
        name: 'downloadable.txt',
        size: '1024',
        mime_type: 'text/plain',
        status: 'complete',
        expires_at: null,
        download_count: 0,
        max_downloads: 0,
      };

      const mockChunks = [
        { idx: 0, discord_message_id: 'msg-123', size: '1024' },
      ];

      (query as jest.Mock).mockImplementation((text: string) => {
        if (text.includes('SELECT')) {
          return Promise.resolve({ rows: [mockShare] });
        }
        if (text.includes('UPDATE shares')) {
          return Promise.resolve({ rowCount: 1 });
        }
        if (text.includes('SELECT * FROM chunks')) {
          return Promise.resolve({ rows: mockChunks });
        }
        return Promise.resolve({ rows: [] });
      });

      (discordStorage.isReady as jest.Mock).mockReturnValue(true);
      (discordStorage.downloadChunk as jest.Mock).mockResolvedValue(Buffer.from('file content'));

      const res = await request(app)
        .get(`/api/v1/share/${validToken}/download`)
        .buffer(true)
        .parse((res, callback) => {
          const data: Buffer[] = [];
          res.on('data', (chunk) => data.push(chunk));
          res.on('end', () => callback(null, Buffer.concat(data)));
        });

      expect(res.status).toBe(200);
      expect(res.headers['content-type']).toContain('text/plain');
      expect(res.headers['content-disposition']).toContain('attachment');
    });

    it('should return 404 for non-existent token', async () => {
      (query as jest.Mock).mockResolvedValue({ rows: [] });

      const res = await request(app).get(`/api/v1/share/${validToken}/download`);

      expect(res.status).toBe(404);
    });

    it('should return 503 when Discord unavailable', async () => {
      const mockShare = {
        file_id: validUuid,
        name: 'test.txt',
        size: '1024',
        mime_type: 'text/plain',
        status: 'complete',
        expires_at: null,
        download_count: 0,
        max_downloads: 0,
      };

      (query as jest.Mock).mockResolvedValue({ rows: [mockShare] });
      (discordStorage.isReady as jest.Mock).mockReturnValue(false);

      const res = await request(app).get(`/api/v1/share/${validToken}/download`);

      expect(res.status).toBe(503);
      expect(res.body.error.message).toContain('unavailable');
    });

    it('should return 404 when file has no chunks', async () => {
      const mockShare = {
        file_id: validUuid,
        name: 'orphan.txt',
        size: '1024',
        mime_type: 'text/plain',
        status: 'complete',
        expires_at: null,
        download_count: 0,
        max_downloads: 0,
      };

      (query as jest.Mock).mockImplementation((text: string) => {
        if (text.includes('SELECT')) {
          return Promise.resolve({ rows: [mockShare] });
        }
        if (text.includes('UPDATE shares')) {
          return Promise.resolve({ rowCount: 1 });
        }
        return Promise.resolve({ rows: [] });
      });

      (discordStorage.isReady as jest.Mock).mockReturnValue(true);

      const res = await request(app).get(`/api/v1/share/${validToken}/download`);

      expect(res.status).toBe(404);
      expect(res.body.error.message).toBe('File content not found');
    });
  });
});
