import fs from 'fs';
import crypto from 'crypto';

const SAMPLE_SIZE = 1024 * 1024; // First 1MB for signature

export async function computeFileSignature(filePath: string, fileName: string, fileSize: number): Promise<string> {
  const fileHandle = await fs.promises.open(filePath, 'r');
  try {
    const bytesToRead = Math.min(SAMPLE_SIZE, fileSize);
    const sampleBuffer = Buffer.alloc(bytesToRead);
    const { bytesRead } = await fileHandle.read(sampleBuffer, 0, bytesToRead, 0);

    const hash = crypto.createHash('sha256');
    hash.update(bytesRead > 0 ? sampleBuffer.subarray(0, bytesRead) : Buffer.alloc(0));
    hash.update(fileSize.toString());
    hash.update(fileName);

    return hash.digest('hex');
  } finally {
    await fileHandle.close();
  }
}
