const fileCache = new Map<string, File>();

export function storeFile(uploadId: string, file: File): void {
  fileCache.set(uploadId, file);
}

export function getFile(uploadId: string): File | undefined {
  return fileCache.get(uploadId);
}

export function removeFile(uploadId: string): void {
  fileCache.delete(uploadId);
}

export function clearCache(): void {
  fileCache.clear();
}

export function getCacheSize(): number {
  return fileCache.size;
}
