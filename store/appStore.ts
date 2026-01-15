import { create } from 'zustand';
import { api } from '../services/api';
import { FileItem, SortOption } from '../types';
import { toast } from 'react-hot-toast';
import { storeFile, getFile, removeFile } from '../services/uploadFileCache';
import { useActivityStore } from './activityStore';

export interface UploadItem {
  id: string;
  fileName: string;
  progress: number;
  status: 'uploading' | 'done' | 'error';
  error?: string;
  fileId?: string;
}

interface AppState {
  files: FileItem[];
  filesLoading: boolean;
  filesError: string | null;
  uploads: UploadItem[];
  
  // UX State
  searchQuery: string;
  sortOption: SortOption;
  skip: number;
  limit: number;
  hasMore: boolean;
  stats: { totalFiles: number; totalSize: number } | null;

  // Actions
  setSearchQuery: (query: string) => void;
  setSortOption: (option: SortOption) => void;
  fetchFiles: (reset?: boolean) => Promise<void>;
  loadMore: () => Promise<void>;
  fetchStats: () => Promise<void>;
  
  startUpload: (file: File) => Promise<void>;
  retryUpload: (uploadId: string) => Promise<void>;
  setUploadProgress: (uploadId: string, progress: number) => void;
  finalizeUpload: (uploadId: string, fileId?: string) => void;
  failUpload: (uploadId: string, errorMsg: string) => void;
  removeUpload: (uploadId: string) => void;
  deleteFile: (fileId: string) => Promise<void>;
}

function normalizeError(error: unknown): string {
  if (typeof error === 'string') return error;
  if (error instanceof Error) {
    const msg = error.message;
    if (msg.includes('Network Error') || msg.includes('Failed to fetch')) {
      return 'Unable to connect to server. Please check your connection.';
    }
    if (msg.includes('timeout')) {
      return 'Request timed out. Please try again.';
    }
    if (msg.includes('413') || msg.includes('Payload Too Large')) {
      return 'File too large. Maximum size is 25MB.';
    }
    if (msg.includes('401') || msg.includes('Unauthorized')) {
      return 'Session expired. Please refresh the page.';
    }
    if (msg.includes('403') || msg.includes('Forbidden')) {
      return 'Permission denied. You may not have access to this resource.';
    }
    return msg;
  }
  return 'An unexpected error occurred. Please try again.';
}

const MOCK_FILES: FileItem[] = [];

export const useAppStore = create<AppState>((set, get) => ({
  files: [],
  filesLoading: false,
  filesError: null,
  uploads: [],
  
  searchQuery: '',
  sortOption: 'newest',
  skip: 0,
  limit: 12,
  hasMore: false,
  stats: null,

  setSearchQuery: (query) => set({ searchQuery: query }),
  
  setSortOption: (option) => {
    set({ sortOption: option });
    get().fetchFiles(true);
  },

  fetchStats: async () => {
    try {
      const { data } = await api.get('/stats');
      if (data.success) {
        set({ stats: { totalFiles: data.totalFiles, totalSize: data.totalSize } });
      }
    } catch (err) {
      console.warn('Failed to fetch stats, using fallback or empty');
    }
  },

  fetchFiles: async (reset = true) => {
    const { sortOption, limit, skip: currentSkip, files } = get();
    const effectiveSkip = reset ? 0 : currentSkip;
    
    set({ filesLoading: true, filesError: null });

    let sortParam = '-created_at';
    if (sortOption === 'oldest') sortParam = 'created_at';
    if (sortOption === 'largest') sortParam = '-size';
    if (sortOption === 'smallest') sortParam = 'size';

    try {
      const { data } = await api.get('/files', {
        params: { 
          skip: effectiveSkip, 
          limit, 
          sort: sortParam 
        }
      });
      
      if (data.success) {
        const newFiles = data.files || [];
        const hasMore = data.hasMore ?? (newFiles.length === limit);
        
        set({ 
          files: reset ? newFiles : [...files, ...newFiles],
          skip: effectiveSkip + newFiles.length,
          hasMore,
          stats: get().stats || { totalFiles: data.total || 0, totalSize: 0 } 
        });
      } else {
        set({ files: reset ? [] : files, hasMore: false });
      }
    } catch (err: any) {
      if (typeof err === 'string' && (err.includes('Network Error') || err.includes('No response'))) {
        console.error('Backend unreachable:', err);
        set({ 
          files: reset ? [] : files, 
          filesError: 'Cannot connect to server. Please check your connection.',
          hasMore: false 
        });
      } else {
        console.error('Fetch failed:', err);
        set({ filesError: typeof err === 'string' ? err : 'Failed to load files' });
      }
    } finally {
      set({ filesLoading: false });
    }
  },

  loadMore: async () => {
    await get().fetchFiles(false);
  },

  startUpload: async (file: File) => {
    const uploadId = 'upload-' + Date.now() + Math.random().toString(36).substr(2, 9);
    
    const newUpload: UploadItem = {
      id: uploadId,
      fileName: file.name,
      progress: 0,
      status: 'uploading'
    };

    storeFile(uploadId, file);
    set(state => ({ uploads: [newUpload, ...state.uploads] }));

    const { addActivity } = useActivityStore.getState();
    addActivity({
      type: 'upload',
      title: 'Upload started',
      description: file.name,
    });

    const formData = new FormData();
    formData.append('file', file);

    try {
      const { data } = await api.post('/upload', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
        onUploadProgress: (progressEvent) => {
          const total = progressEvent.total || file.size;
          const progress = Math.round((progressEvent.loaded * 100) / total);
          get().setUploadProgress(uploadId, progress);
        }
      });

      if (data.success) {
        removeFile(uploadId);
        get().finalizeUpload(uploadId, data.fileId);
        get().fetchFiles(true);
        toast.success(`Uploaded ${file.name}`);
        get().fetchStats();
        
        addActivity({
          type: 'success',
          title: 'Upload complete',
          description: file.name,
        });
      }
    } catch (err) {
      const errorMsg = normalizeError(err);
      console.error('Upload failed:', err);
      get().failUpload(uploadId, errorMsg);
      toast.error(`Failed to upload ${file.name}`);
      
      addActivity({
        type: 'error',
        title: 'Upload failed',
        description: `${file.name}: ${errorMsg}`,
        action: {
          label: 'Retry',
          kind: 'retry_upload',
          payload: { uploadId },
        },
      });
    }
  },

  retryUpload: async (uploadId: string) => {
    const file = getFile(uploadId);
    if (!file) {
      toast.error('File no longer available. Please upload again.');
      return;
    }

    set(state => ({
      uploads: state.uploads.map(u => 
        u.id === uploadId ? { ...u, status: 'uploading', progress: 0, error: undefined } : u
      )
    }));

    const { addActivity } = useActivityStore.getState();
    addActivity({
      type: 'upload',
      title: 'Retrying upload',
      description: file.name,
    });

    const formData = new FormData();
    formData.append('file', file);

    try {
      const { data } = await api.post('/upload', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
        onUploadProgress: (progressEvent) => {
          const total = progressEvent.total || file.size;
          const progress = Math.round((progressEvent.loaded * 100) / total);
          get().setUploadProgress(uploadId, progress);
        }
      });

      if (data.success) {
        removeFile(uploadId);
        get().finalizeUpload(uploadId, data.fileId);
        get().fetchFiles(true);
        toast.success(`Uploaded ${file.name}`);
        get().fetchStats();
        
        addActivity({
          type: 'success',
          title: 'Upload complete',
          description: file.name,
        });
      }
    } catch (err) {
      const errorMsg = normalizeError(err);
      console.error('Upload retry failed:', err);
      get().failUpload(uploadId, errorMsg);
      toast.error(`Failed to upload ${file.name}`);
      
      addActivity({
        type: 'error',
        title: 'Upload failed',
        description: `${file.name}: ${errorMsg}`,
        action: {
          label: 'Retry',
          kind: 'retry_upload',
          payload: { uploadId },
        },
      });
    }
  },

  setUploadProgress: (uploadId, progress) => {
    set(state => ({
      uploads: state.uploads.map(u => u.id === uploadId ? { ...u, progress } : u)
    }));
  },

  finalizeUpload: (uploadId, fileId) => {
    set(state => ({
      uploads: state.uploads.map(u => u.id === uploadId ? { ...u, status: 'done', fileId, progress: 100 } : u)
    }));
    setTimeout(() => {
        get().removeUpload(uploadId);
    }, 3000);
  },

  failUpload: (uploadId, errorMsg) => {
    set(state => ({
      uploads: state.uploads.map(u => u.id === uploadId ? { ...u, status: 'error', error: errorMsg } : u)
    }));
  },

  removeUpload: (uploadId) => {
    removeFile(uploadId);
    set(state => ({
      uploads: state.uploads.filter(u => u.id !== uploadId)
    }));
  },

  deleteFile: async (fileId) => {
    const file = get().files.find(f => f.id === fileId);
    const prevFiles = get().files;
    set(state => ({ files: state.files.filter(f => f.id !== fileId) }));

    const { addActivity } = useActivityStore.getState();
    if (file) {
      addActivity({
        type: 'info',
        title: 'File deleted',
        description: file.name,
      });
    }

    try {
      await api.post(`/files/${fileId}/delete`);
      toast.success('File deleted');
      get().fetchStats();
    } catch (err: any) {
      set({ files: prevFiles });
      const errorMsg = typeof err === 'string' ? err : 'Failed to delete file';
      console.error('Delete failed:', err);
      toast.error(`Failed to delete file: ${errorMsg}`);
    }
  }
}));