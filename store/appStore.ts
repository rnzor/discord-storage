import { create } from 'zustand';
import { api } from '../services/api';
import { FileItem, SortOption } from '../types';
import { toast } from 'react-hot-toast';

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
  setUploadProgress: (uploadId: string, progress: number) => void;
  finalizeUpload: (uploadId: string, fileId?: string) => void;
  failUpload: (uploadId: string, errorMsg: string) => void;
  removeUpload: (uploadId: string) => void;
  deleteFile: (fileId: string) => Promise<void>;
}

// Mock data for demo fallback - DISABLED in production
// Kept for development only when API is unreachable
const MOCK_FILES: FileItem[] = []; // Empty by default, demo mode disabled

export const useAppStore = create<AppState>((set, get) => ({
  files: [],
  filesLoading: false,
  filesError: null,
  uploads: [],
  
  searchQuery: '',
  sortOption: 'newest',
  skip: 0,
  limit: 12, // Grid items per page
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
      // If stats fail, we just don't show them or rely on client-side calc
      console.warn('Failed to fetch stats, using fallback or empty');
    }
  },

  fetchFiles: async (reset = true) => {
    const { sortOption, limit, skip: currentSkip, files } = get();
    
    // If resetting, start from 0. Else use current skip.
    const effectiveSkip = reset ? 0 : currentSkip;
    
    set({ filesLoading: true, filesError: null });

    // Map frontend sort option to API param
    // Frontend uses 'uploaded_at' but API backend uses 'created_at' (same column)
    let sortParam = '-created_at'; // default newest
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
        // Fallback logic for hasMore if API doesn't provide it
        const hasMore = data.hasMore ?? (newFiles.length === limit);
        
        set({ 
          files: reset ? newFiles : [...files, ...newFiles],
          skip: effectiveSkip + newFiles.length,
          hasMore,
          // Update partial stats if full stats endpoint failed earlier
          stats: get().stats || { totalFiles: data.total || 0, totalSize: 0 } 
        });
      } else {
        set({ files: reset ? [] : files, hasMore: false });
      }
    } catch (err: any) {
      // Check for network error (offline/no backend)
      if (typeof err === 'string' && (err.includes('Network Error') || err.includes('No response'))) {
        // Show error state, no demo fallback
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

    set(state => ({ uploads: [newUpload, ...state.uploads] }));

    const formData = new FormData();
    formData.append('file', file);

    try {
      // Attempt real upload
      const { data } = await api.post('/upload', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
        onUploadProgress: (progressEvent) => {
          const total = progressEvent.total || file.size;
          const progress = Math.round((progressEvent.loaded * 100) / total);
          get().setUploadProgress(uploadId, progress);
        }
      });

      if (data.success) {
        get().finalizeUpload(uploadId, data.fileId);
        // Refresh files to show new one at top (if sorting by newest)
        get().fetchFiles(true);
        toast.success(`Uploaded ${file.name}`);
        // Refresh stats
        get().fetchStats();
      }
    } catch (err: any) {
      // Show error, no mock fallback
      console.error('Upload failed:', err);
      const errorMsg = typeof err === 'string' ? err : 'Upload failed';
      get().failUpload(uploadId, errorMsg);
      toast.error(`Failed to upload ${file.name}: ${errorMsg}`);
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
    set(state => ({
      uploads: state.uploads.filter(u => u.id !== uploadId)
    }));
  },

  deleteFile: async (fileId) => {
    const prevFiles = get().files;
    set(state => ({ files: state.files.filter(f => f.id !== fileId) }));

    try {
      await api.post(`/files/${fileId}/delete`);
      toast.success('File deleted');
      get().fetchStats();
    } catch (err: any) {
      // Restore files on error
      set({ files: prevFiles });
      const errorMsg = typeof err === 'string' ? err : 'Failed to delete file';
      console.error('Delete failed:', err);
      toast.error(`Failed to delete file: ${errorMsg}`);
    }
  }
}));