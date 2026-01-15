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

// Mock data for demo fallback
const MOCK_FILES: FileItem[] = [
  {
    id: 'demo-1',
    name: 'Project_Specs_v2.pdf',
    size: 2450000,
    mimeType: 'application/pdf',
    uploadedAt: new Date(Date.now() - 1000 * 60 * 60 * 2).toISOString(),
    chunks: 1,
    status: 'completed'
  },
  {
    id: 'demo-2',
    name: 'Design_System_Assets.zip',
    size: 15400000,
    mimeType: 'application/zip',
    uploadedAt: new Date(Date.now() - 1000 * 60 * 60 * 24).toISOString(),
    chunks: 1,
    status: 'completed'
  },
  {
    id: 'demo-3',
    name: 'Intro_Animation_Draft.mp4',
    size: 54000000,
    mimeType: 'video/mp4',
    uploadedAt: new Date(Date.now() - 1000 * 60 * 60 * 48).toISOString(),
    chunks: 1,
    status: 'completed'
  }
];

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

    // Map sort option to API param
    let sortParam = '-uploaded_at'; // default newest
    if (sortOption === 'oldest') sortParam = 'uploaded_at';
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
        if (reset) {
          console.warn('Backend unreachable. Loading demo data.');
          set({ files: MOCK_FILES, hasMore: false });
          toast('Demo Mode: Backend offline', { 
            icon: '⚠️',
            id: 'demo-mode-toast',
            style: { background: '#FFF3CD', color: '#856404', fontSize: '13px' }
          });
        }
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
        // Ideally we prepend locally, but fetching ensures consistency
        get().fetchFiles(true);
        toast.success(`Uploaded ${file.name}`);
        // Refresh stats
        get().fetchStats();
      }
    } catch (err: any) {
       // Mock fallback
       if (typeof err === 'string' && (err.includes('Network Error') || err.includes('No response'))) {
         let progress = 0;
         const interval = setInterval(() => {
             progress += 10;
             get().setUploadProgress(uploadId, progress);
             if (progress >= 100) {
                 clearInterval(interval);
                 const mockFileId = 'mock-' + Date.now();
                 get().finalizeUpload(uploadId, mockFileId);
                 const mockFile: FileItem = {
                     id: mockFileId,
                     name: file.name,
                     size: file.size,
                     mimeType: file.type,
                     uploadedAt: new Date().toISOString(),
                     chunks: 1,
                     status: 'completed'
                 };
                 set(state => ({ files: [mockFile, ...state.files] }));
                 toast.success(`(Demo) Uploaded ${file.name}`);
             }
         }, 200);
         return;
       }
       get().failUpload(uploadId, typeof err === 'string' ? err : 'Upload failed');
       toast.error(`Failed to upload ${file.name}`);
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
      if (typeof err === 'string' && (err.includes('Network Error') || err.includes('No response'))) {
        toast.success('(Demo) File deleted');
        return;
      }
      set({ files: prevFiles });
      toast.error('Failed to delete file');
    }
  }
}));