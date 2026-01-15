import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { FileItem } from '../types';

interface ExplorerState {
  viewMode: 'grid' | 'list';
  selectedFile: FileItem | null;
  breadcrumbs: string[];
  isDetailsOpen: boolean;

  setViewMode: (mode: 'grid' | 'list') => void;
  selectFile: (file: FileItem | null) => void;
  setBreadcrumbs: (crumbs: string[]) => void;
  toggleDetails: () => void;
  openDetails: () => void;
  closeDetails: () => void;
  addBreadcrumb: (crumb: string) => void;
  popBreadcrumb: () => void;
}

const safeJsonParse = (json: string | null, fallback: unknown) => {
  if (!json) return fallback;
  try {
    return JSON.parse(json);
  } catch {
    return fallback;
  }
};

const createLocalStorage = () => ({
  getItem: (name: string): string | null => {
    if (typeof window === 'undefined') return null;
    return safeJsonParse(window.localStorage.getItem(name), null) as string | null;
  },
  setItem: (name: string, value: string): void => {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(name, value);
    }
  },
  removeItem: (name: string): void => {
    if (typeof window !== 'undefined') {
      window.localStorage.removeItem(name);
    }
  },
});

export const useExplorerStore = create<ExplorerState>()(
  persist(
    (set, get) => ({
      viewMode: 'grid',
      selectedFile: null,
      breadcrumbs: ['My Files'],
      isDetailsOpen: true,

      setViewMode: (mode) => {
        localStorage.setItem('viewMode', mode);
        set({ viewMode: mode });
      },

      selectFile: (file) => {
        set({ selectedFile: file });
        if (file && !get().isDetailsOpen) {
          set({ isDetailsOpen: true });
        }
      },

      setBreadcrumbs: (crumbs) => {
        set({ breadcrumbs: crumbs });
      },

      toggleDetails: () => {
        set((state) => ({ isDetailsOpen: !state.isDetailsOpen }));
      },

      openDetails: () => {
        set({ isDetailsOpen: true });
      },

      closeDetails: () => {
        set({ isDetailsOpen: false, selectedFile: null });
      },

      addBreadcrumb: (crumb) => {
        set((state) => ({
          breadcrumbs: [...state.breadcrumbs, crumb]
        }));
      },

      popBreadcrumb: () => {
        set((state) => ({
          breadcrumbs: state.breadcrumbs.slice(0, -1)
        }));
      },
    }),
    {
      name: 'ds-explorer-store',
      storage: createJSONStorage(() => createLocalStorage()),
      partialize: (state) => ({
        viewMode: state.viewMode,
        isDetailsOpen: state.isDetailsOpen,
      }),
    }
  )
);
