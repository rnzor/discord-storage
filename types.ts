import React from 'react';

export interface FileItem {
  id: string;
  name: string;
  size: number;
  mimeType: string;
  uploadedAt: string;
  chunks: number;
  status: 'pending' | 'processing' | 'completed' | 'failed';
}

export interface ListFilesResponse {
  success: boolean;
  files: FileItem[];
  total: number;
  hasMore: boolean;
}

export interface UploadResponse {
  success: boolean;
  fileId: string;
  fileName: string;
  size: number;
  uploadedAt: string;
}

export interface StatsResponse {
  success: boolean;
  totalFiles: number;
  totalSize: number;
}

export interface User {
  id: string;
  username: string;
  avatarUrl?: string;
}

export interface StatCardProps {
  title: string;
  value: string;
  icon: React.ReactNode;
  trend?: string;
  trendUp?: boolean;
}

export type SortOption = 'newest' | 'oldest' | 'largest' | 'smallest';

// Sync Agent Types
export interface Device {
  id: string;
  name: string;
  platform: 'windows' | 'mac' | 'linux' | 'unknown';
  status: 'online' | 'offline';
  lastSeen: string;
  watchedFolder?: string;
  currentActivity?: 'idle' | 'uploading' | 'scanning' | 'error';
  version?: string;
}

export interface SyncStats {
  totalSyncedFiles: number;
  totalSyncedSize: number;
  activeUploads: number;
}