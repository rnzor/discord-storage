import fs from 'fs';

export interface ChunkMetadata {
  index: number;
  size: number;
  eof: boolean;
}

export async function* readFileChunks(
  filePath: string,
  chunkSize: number
): AsyncGenerator<Buffer, void, void> {
  const fileHandle = await fs.promises.open(filePath, 'r');
  let offset = 0;
  let index = 0;

  try {
    const fileStats = await fileHandle.stat();
    const totalSize = fileStats.size;

    while (offset < totalSize) {
      const bytesToRead = Math.min(chunkSize, totalSize - offset);
      const buffer = Buffer.alloc(bytesToRead);

      const { bytesRead } = await fileHandle.read(buffer, 0, bytesToRead, offset);

      if (bytesRead === 0) {
        break;
      }

      const isEof = offset + bytesRead >= totalSize;
      const chunk = bytesRead === chunkSize ? buffer : buffer.subarray(0, bytesRead);

      offset += bytesRead;

      yield chunk;
      index++;
    }
  } finally {
    await fileHandle.close();
  }
}

export async function* enumerateChunks(
  filePath: string,
  chunkSize: number,
  startIndex: number = 0
): AsyncGenerator<[number, Buffer], void, void> {
  const fileHandle = await fs.promises.open(filePath, 'r');
  let offset = 0;
  let index = 0;

  try {
    const fileStats = await fileHandle.stat();
    const totalSize = fileStats.size;

    while (offset < totalSize) {
      if (index < startIndex) {
        const bytesToSkip = Math.min(chunkSize, totalSize - offset);
        offset += bytesToSkip;
        index++;
        continue;
      }

      const bytesToRead = Math.min(chunkSize, totalSize - offset);
      const buffer = Buffer.alloc(bytesToRead);
      const { bytesRead } = await fileHandle.read(buffer, 0, bytesToRead, offset);

      if (bytesRead === 0) {
        break;
      }

      const chunk = bytesRead === chunkSize ? buffer : buffer.subarray(0, bytesRead);
      offset += bytesRead;

      yield [index, chunk];
      index++;
    }
  } finally {
    await fileHandle.close();
  }
}

export async function getTotalChunks(filePath: string, chunkSize: number): Promise<number> {
  const stats = await fs.promises.stat(filePath);
  return Math.ceil(stats.size / chunkSize);
}
