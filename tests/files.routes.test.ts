import request from 'supertest';
import app from '../src/app';
import { query, tx } from '../src/db';
import { discordStorage } from '../src/discord/DiscordStorage';

const validUuid = '550e8400-e29b-41d4-a716-446655440000';

jest.mock('../src/db', () => ({
  query: jest.fn(),
  tx: jest.fn(),
  close: jest.fn(),
}));

jest.mock('../src/discord/DiscordStorage', () => ({
  discordStorage: {
    init: jest.fn(),
    isReady: jest.fn(),
    uploadChunk: jest.fn(),
    downloadChunk: jest.fn(),
    deleteChunk: jest.fn(),
  },
}));

describe('Files Routes', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('GET /api/v1/files', () => {
    it('should return paginated list of files', async () => {
      const mockFiles = [
        {
          id: validUuid,
          name: 'test.txt',
          size: '1024',
          mime_type: 'text/plain',
          created_at: new Date(),
          status: 'complete',
          chunk_count: 1,
        },
      ];

      (query as jest.Mock).mockImplementation((text: string) => {
        if (text.includes('COUNT(*)')) {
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
      expect(res.body.total).toBe(1);
      expect(res.body.hasMore).toBe(false);
    });

    it('should handle pagination parameters', async () => {
      (query as jest.Mock).mockImplementation((text: string) => {
        if (text.includes('COUNT(*)')) {
          return Promise.resolve({ rows: [{ count: '100' }] });
        }
        if (text.includes('LIMIT')) {
          return Promise.resolve({ rows: [] });
        }
        return Promise.resolve({ rows: [] });
      });

      const res = await request(app)
        .get('/api/v1/files')
        .query({ skip: '20', limit: '10', sort: 'size' });

      expect(res.status).toBe(200);
      expect(query).toHaveBeenCalledWith(
        expect.stringContaining('OFFSET $2'),
        expect.arrayContaining([10, 20])
      );
    });

    it('should reject invalid pagination', async () => {
      const res = await request(app)
        .get('/api/v1/files')
        .query({ limit: 'not-a-number' });

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });
  });

  describe('GET /api/v1/files/:id', () => {
    it('should return file details with chunks', async () => {
      const mockFile = {
        id: validUuid,
        name: 'document.pdf',
        size: '5242880',
        mime_type: 'application/pdf',
        created_at: new Date(),
        status: 'complete',
      };

      const mockChunks = [
        { idx: 0, size: '5242880', checksum: 'abc123' },
      ];

      (query as jest.Mock).mockImplementation((text: string) => {
        if (text.includes('SELECT * FROM files')) {
          return Promise.resolve({ rows: [mockFile] });
        }
        if (text.includes('SELECT idx, size')) {
          return Promise.resolve({ rows: mockChunks });
        }
        return Promise.resolve({ rows: [] });
      });

      const res = await request(app).get(`/api/v1/files/${validUuid}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.file.name).toBe('document.pdf');
      expect(res.body.file.chunks).toHaveLength(1);
    });

    it('should return 404 for non-existent file', async () => {
      (query as jest.Mock).mockResolvedValue({ rows: [] });

      const res = await request(app).get(`/api/v1/files/${validUuid}`);

      expect(res.status).toBe(404);
      expect(res.body.error.message).toBe('File not found');
    });

    it('should reject invalid UUID', async () => {
      const res = await request(app).get('/api/v1/files/invalid-uuid');

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });
  });

  describe('POST /api/v1/files/:id/delete', () => {
    it('should soft delete a file', async () => {
      (tx as jest.Mock).mockImplementation(async (cb) => {
        const mockClient = {
          query: jest.fn()
            .mockResolvedValueOnce({ rows: [{ id: validUuid }] })
            .mockResolvedValueOnce({ rows: [{ discord_message_id: 'discord-msg-123' }] }),
        };
        return cb(mockClient);
      });

      (discordStorage.isReady as jest.Mock).mockReturnValue(true);
      (discordStorage.deleteChunk as jest.Mock).mockResolvedValue(undefined);

      const res = await request(app).post(`/api/v1/files/${validUuid}/delete`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.message).toBe('File deleted successfully');
    });

    it('should return 404 for non-existent file', async () => {
      (tx as jest.Mock).mockImplementation(async (cb) => {
        const mockClient = { query: jest.fn().mockResolvedValueOnce({ rows: [] }) };
        return cb(mockClient);
      });

      const res = await request(app).post(`/api/v1/files/${validUuid}/delete`);

      expect(res.status).toBe(404);
    });

    it('should not fail if Discord delete fails', async () => {
      (tx as jest.Mock).mockImplementation(async (cb) => {
        const mockClient = {
          query: jest.fn()
            .mockResolvedValueOnce({ rows: [{ id: validUuid }] })
            .mockResolvedValueOnce({ rows: [{ discord_message_id: 'msg-123' }] }),
        };
        return cb(mockClient);
      });

      (discordStorage.isReady as jest.Mock).mockReturnValue(true);
      (discordStorage.deleteChunk as jest.Mock).mockRejectedValue(new Error('Delete failed'));

      const res = await request(app).post(`/api/v1/files/${validUuid}/delete`);

      expect(res.status).toBe(200);
    });
  });

  describe('POST /api/v1/files/:id/share', () => {
    it('should create a share link', async () => {
      (query as jest.Mock).mockImplementation((text: string) => {
        if (text.includes('SELECT')) {
          return Promise.resolve({ rows: [{ id: validUuid }] });
        }
        if (text.includes('INSERT INTO shares')) {
          return Promise.resolve({ rowCount: 1 });
        }
        return Promise.resolve({ rows: [] });
      });

      const res = await request(app)
        .post(`/api/v1/files/${validUuid}/share`)
        .send({ expiresIn: 7, maxDownloads: 10 });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.token).toBeDefined();
      expect(res.body.token.length).toBe(32);
      expect(res.body.link).toContain(res.body.token);
      expect(res.body.expiresAt).toBeDefined();
    });

    it('should create share without expiration', async () => {
      (query as jest.Mock).mockImplementation((text: string) => {
        if (text.includes('SELECT')) {
          return Promise.resolve({ rows: [{ id: validUuid }] });
        }
        return Promise.resolve({ rows: [] });
      });

      const res = await request(app)
        .post(`/api/v1/files/${validUuid}/share`)
        .send({});

      expect(res.status).toBe(200);
      expect(res.body.expiresAt).toBeNull();
    });

    it('should return 404 for non-existent file', async () => {
      (query as jest.Mock).mockResolvedValue({ rows: [] });

      const res = await request(app)
        .post(`/api/v1/files/${validUuid}/share`)
        .send({ expiresIn: 7 });

      expect(res.status).toBe(404);
    });

    it('should reject invalid share options', async () => {
      const res = await request(app)
        .post(`/api/v1/files/${validUuid}/share`)
        .send({ expiresIn: 400 }); // > 365 days

      expect(res.status).toBe(400);
    });
  });
});
