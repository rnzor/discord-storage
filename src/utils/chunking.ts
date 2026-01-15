import crypto from 'crypto';
import { Buffer } from 'buffer';

export const CHUNK_SIZE = 5 * 1024 * 1024; // 5MB chunks for Discord compatibility (8MB attachment limit)

export const chunkBuffer = (buffer: Buffer): Buffer[] => {
  const chunks: Buffer[] = [];
  for (let i = 0; i < buffer.length; i += CHUNK_SIZE) {
    chunks.push(buffer.subarray(i, i + CHUNK_SIZE));
  }
  return chunks;
};

export const sha256 = (buffer: Buffer): string => {
  return crypto.createHash('sha256').update(buffer).digest('hex');
};