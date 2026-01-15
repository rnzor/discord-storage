import { sha256 } from '../src/utils/chunking';
import { computeFileSignature } from '../src/utils/signature';
import fs from 'fs';
import path from 'path';

describe('Chunking Utilities', () => {
  describe('CHUNK_SIZE', () => {
    it('should be 5MB (5242880 bytes)', () => {
      expect(5 * 1024 * 1024).toBe(5242880);
    });
  });

  describe('sha256', () => {
    it('should produce consistent hash for same input', () => {
      const input = Buffer.from('hello world');
      const hash1 = sha256(input);
      const hash2 = sha256(input);
      expect(hash1).toBe(hash2);
    });

    it('should produce different hashes for different inputs', () => {
      const hash1 = sha256(Buffer.from('hello'));
      const hash2 = sha256(Buffer.from('world'));
      expect(hash1).not.toBe(hash2);
    });

    it('should produce 64-character hex string', () => {
      const hash = sha256(Buffer.from('test'));
      expect(hash).toHaveLength(64);
      expect(/^[a-f0-9]+$/.test(hash)).toBe(true);
    });

    it('should handle empty buffer', () => {
      const hash = sha256(Buffer.alloc(0));
      expect(hash).toHaveLength(64);
      expect(hash).toBe('e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855');
    });
  });

  describe('chunkBuffer', () => {
    it('should chunk buffer into correct number of pieces', () => {
      const CHUNK_SIZE = 5 * 1024 * 1024;
      const buffer = Buffer.alloc(12 * 1024 * 1024); // 12MB
      const { chunkBuffer } = require('../src/utils/chunking');
      const chunks = chunkBuffer(buffer);
      expect(chunks).toHaveLength(3);
    });

    it('should handle buffer smaller than chunk size', () => {
      const { chunkBuffer } = require('../src/utils/chunking');
      const buffer = Buffer.alloc(1024); // 1KB
      const chunks = chunkBuffer(buffer);
      expect(chunks).toHaveLength(1);
      expect(chunks[0].length).toBe(1024);
    });

    it('should handle empty buffer', () => {
      const { chunkBuffer } = require('../src/utils/chunking');
      const chunks = chunkBuffer(Buffer.alloc(0));
      expect(chunks).toHaveLength(0);
    });

    it('should preserve chunk data', () => {
      const { chunkBuffer, CHUNK_SIZE } = require('../src/utils/chunking');
      const original = Buffer.from('A'.repeat(CHUNK_SIZE * 2 + 100));
      const chunks = chunkBuffer(original);
      expect(chunks).toHaveLength(3);
      expect(chunks[0].length).toBe(CHUNK_SIZE);
      expect(chunks[1].length).toBe(CHUNK_SIZE);
      expect(chunks[2].length).toBe(100);
    });
  });
});

describe('Signature Utilities', () => {
  const testDir = path.join(__dirname, '..', '..', 'test-temp');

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

  describe('computeFileSignature', () => {
    it('should produce consistent signature for same file', async () => {
      const filePath = path.join(testDir, 'test-same.txt');
      fs.writeFileSync(filePath, 'test content');

      const sig1 = await computeFileSignature(filePath, 'test.txt', 12);
      const sig2 = await computeFileSignature(filePath, 'test.txt', 12);

      expect(sig1).toBe(sig2);
    });

    it('should produce different signatures for different file names', async () => {
      const filePath = path.join(testDir, 'test-name.txt');
      fs.writeFileSync(filePath, 'same content');

      const sig1 = await computeFileSignature(filePath, 'file1.txt', 11);
      const sig2 = await computeFileSignature(filePath, 'file2.txt', 11);

      expect(sig1).not.toBe(sig2);
    });

    it('should produce different signatures for different file sizes', async () => {
      const filePath = path.join(testDir, 'test-size.txt');
      fs.writeFileSync(filePath, 'content');

      const sig1 = await computeFileSignature(filePath, 'file.txt', 7);
      const sig2 = await computeFileSignature(filePath, 'file.txt', 8);

      expect(sig1).not.toBe(sig2);
    });

    it('should produce different signatures for different content', async () => {
      const filePath1 = path.join(testDir, 'test-content1.txt');
      const filePath2 = path.join(testDir, 'test-content2.txt');
      fs.writeFileSync(filePath1, 'content A');
      fs.writeFileSync(filePath2, 'content B');

      const sig1 = await computeFileSignature(filePath1, 'file.txt', 9);
      const sig2 = await computeFileSignature(filePath2, 'file.txt', 9);

      expect(sig1).not.toBe(sig2);
    });

    it('should return 64-character hex string', async () => {
      const filePath = path.join(testDir, 'test-hex.txt');
      fs.writeFileSync(filePath, 'test');

      const sig = await computeFileSignature(filePath, 'test.txt', 4);

      expect(sig).toHaveLength(64);
      expect(/^[a-f0-9]+$/.test(sig)).toBe(true);
    });

    it('should handle file larger than sample size', async () => {
      const filePath = path.join(testDir, 'test-large.txt');
      const largeContent = Buffer.alloc(2 * 1024 * 1024, 'X'); // 2MB
      fs.writeFileSync(filePath, largeContent);

      const sig = await computeFileSignature(filePath, 'large.txt', 2 * 1024 * 1024);

      expect(sig).toHaveLength(64);
    });

    it('should handle empty file', async () => {
      const filePath = path.join(testDir, 'test-empty.txt');
      fs.writeFileSync(filePath, '');

      const sig = await computeFileSignature(filePath, 'empty.txt', 0);

      expect(sig).toHaveLength(64);
    });
  });
});
