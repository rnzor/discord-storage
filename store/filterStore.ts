import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export type SortOption = 'newest' | 'oldest' | 'largest' | 'smallest';
export type FileType = 'all' | 'images' | 'videos' | 'documents' | 'archives';
export type FileStatus = 'all' | 'complete' | 'uploading' | 'failed';

export interface ViewConfig {
  filterType: FileType;
  filterStatus: FileStatus;
  sortBy: SortOption;
}

interface SelectionState {
  selectedIds: Set<string>;
  selectSingle: (id: string) => void;
  selectMultiple: (id: string, multi: boolean) => void;
  selectRange: (endId: string, allIds: string[]) => void;
  toggleSelection: (id: string) => void;
  clearSelection: () => void;
  selectAll: (ids: string[]) => void;
  isSelected: (id: string) => boolean;
}

export const useSelectionStore = create<SelectionState>()(
  persist(
    (set, get) => ({
      selectedIds: new Set<string>(),

      selectSingle: (id) => set({ selectedIds: new Set([id]) }),

      selectMultiple: (id, multi) => set((state) => {
        const newSet = new Set(multi ? state.selectedIds : []);
        newSet.add(id);
        return { selectedIds: newSet };
      }),

      selectRange: (endId, allIds) => set((state) => {
        const newSet = new Set(state.selectedIds);
        const startId = state.selectedIds.size > 0 
          ? Array.from(state.selectedIds).pop() 
          : allIds[0];
        
        if (!startId) return { selectedIds: newSet };

        const startIndex = allIds.indexOf(startId);
        const endIndex = allIds.indexOf(endId);
        const minIndex = Math.min(startIndex, endIndex);
        const maxIndex = Math.max(startIndex, endIndex);

        for (let i = minIndex; i <= maxIndex; i++) {
          newSet.add(allIds[i]);
        }
        return { selectedIds: newSet };
      }),

      toggleSelection: (id) => set((state) => {
        const newSet = new Set(state.selectedIds);
        if (newSet.has(id)) {
          newSet.delete(id);
        } else {
          newSet.add(id);
        }
        return { selectedIds: newSet };
      }),

      clearSelection: () => set({ selectedIds: new Set() }),

      selectAll: (ids) => set({ selectedIds: new Set(ids) }),

      isSelected: (id) => get().selectedIds.has(id),
    }),
    {
      name: 'ds-selection-store',
      partialize: () => ({}),
    }
  )
);

interface FilterState extends ViewConfig {
  setFilterType: (type: FileType) => void;
  setFilterStatus: (status: FileStatus) => void;
  setSortBy: (sort: SortOption) => void;
  resetFilters: () => void;
}

export const useFilterStore = create<FilterState>()(
  persist(
    (set) => ({
      filterType: 'all',
      filterStatus: 'all',
      sortBy: 'newest',

      setFilterType: (type) => set({ filterType: type }),
      setFilterStatus: (status) => set({ filterStatus: status }),
      setSortBy: (sort) => set({ sortBy: sort }),
      resetFilters: () => set({ filterType: 'all', filterStatus: 'all', sortBy: 'newest' }),
    }),
    {
      name: 'ds-filter-store',
    }
  )
);

export const filterFiles = (
  files: any[],
  config: ViewConfig
): any[] => {
  let filtered = [...files];

  if (config.filterType !== 'all') {
    filtered = filtered.filter((file) => {
      switch (config.filterType) {
        case 'images':
          return file.mimeType.startsWith('image/');
        case 'videos':
          return file.mimeType.startsWith('video/');
        case 'documents':
          return (
            file.mimeType.includes('pdf') ||
            file.mimeType.includes('markdown') ||
            file.mimeType.includes('text') ||
            file.mimeType.includes('document') ||
            file.mimeType.includes('word') ||
            file.mimeType.includes('spreadsheet') ||
            file.mimeType.includes('presentation') ||
            file.mimeType.includes('json') ||
            file.mimeType.includes('xml') ||
            file.mimeType.includes('code')
          );
        case 'archives':
          return (
            file.mimeType.includes('zip') ||
            file.mimeType.includes('rar') ||
            file.mimeType.includes('tar') ||
            file.mimeType.includes('gz') ||
            file.mimeType.includes('7z')
          );
        default:
          return true;
      }
    });
  }

  if (config.filterStatus !== 'all') {
    filtered = filtered.filter((file) => {
      const status = file.status;
      if (config.filterStatus === 'failed') {
        return status === 'failed';
      }
      return status !== 'failed';
    });
  }

  filtered.sort((a, b) => {
    switch (config.sortBy) {
      case 'newest':
        return new Date(b.uploadedAt || 0).getTime() - new Date(a.uploadedAt || 0).getTime();
      case 'oldest':
        return new Date(a.uploadedAt || 0).getTime() - new Date(b.uploadedAt || 0).getTime();
      case 'largest':
        return b.size - a.size;
      case 'smallest':
        return a.size - b.size;
      default:
        return 0;
    }
  });

  return filtered;
};

export const getFileTypeCounts = (files: any[]) => {
  const counts = {
    all: files.length,
    images: 0,
    videos: 0,
    documents: 0,
    archives: 0,
  };

  files.forEach((file) => {
    if (file.mimeType.startsWith('image/')) counts.images++;
    else if (file.mimeType.startsWith('video/')) counts.videos++;
    else if (
      file.mimeType.includes('pdf') ||
      file.mimeType.includes('markdown') ||
      file.mimeType.includes('text') ||
      file.mimeType.includes('document') ||
      file.mimeType.includes('word') ||
      file.mimeType.includes('spreadsheet') ||
      file.mimeType.includes('presentation') ||
      file.mimeType.includes('json') ||
      file.mimeType.includes('xml') ||
      file.mimeType.includes('code')
    ) {
      counts.documents++;
    } else if (
      file.mimeType.includes('zip') ||
      file.mimeType.includes('rar') ||
      file.mimeType.includes('tar') ||
      file.mimeType.includes('gz') ||
      file.mimeType.includes('7z')
    ) {
      counts.archives++;
    }
  });

  return counts;
};
