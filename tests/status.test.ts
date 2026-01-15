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

describe('Status Endpoint', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('GET /api/v1/status', () => {
    it('should return status with dbReady and discordReady', async () => {
      (query as jest.Mock).mockResolvedValue({ rows: [{ '?column?': 1 }] });
      (discordStorage.isReady as jest.Mock).mockReturnValue(true);

      const res = await request(app).get('/api/v1/status');

      expect(res.status).toBe(200);
      expect(res.body.api).toBe('ok');
      expect(res.body.dbReady).toBe(true);
      expect(res.body.discordReady).toBe(true);
      expect(res.body.requestId).toBeDefined();
      expect(res.body.uptimeSeconds).toBeDefined();
      expect(typeof res.body.uptimeSeconds).toBe('number');
      expect(res.body.version).toBeDefined();
      expect(res.body.timestamp).toBeDefined();
    });

    it('should return dbReady false when database is down', async () => {
      (query as jest.Mock).mockRejectedValue(new Error('Connection refused'));
      (discordStorage.isReady as jest.Mock).mockReturnValue(true);

      const res = await request(app).get('/api/v1/status');

      expect(res.status).toBe(200);
      expect(res.body.dbReady).toBe(false);
      expect(res.body.discordReady).toBe(true);
      expect(res.body.requestId).toBeDefined();
    });

    it('should return discordReady false when Discord is disconnected', async () => {
      (query as jest.Mock).mockResolvedValue({ rows: [{ '?column?': 1 }] });
      (discordStorage.isReady as jest.Mock).mockReturnValue(false);

      const res = await request(app).get('/api/v1/status');

      expect(res.status).toBe(200);
      expect(res.body.dbReady).toBe(true);
      expect(res.body.discordReady).toBe(false);
    });

    it('should return both false when both services are down', async () => {
      (query as jest.Mock).mockRejectedValue(new Error('Connection refused'));
      (discordStorage.isReady as jest.Mock).mockReturnValue(false);

      const res = await request(app).get('/api/v1/status');

      expect(res.status).toBe(200);
      expect(res.body.dbReady).toBe(false);
      expect(res.body.discordReady).toBe(false);
    });
  });
});
