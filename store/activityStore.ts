import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import type { StateStorage } from 'zustand/middleware';

export type ActivityType = 'info' | 'success' | 'warning' | 'error' | 'upload' | 'share';

export interface ActivityAction {
  label: string;
  kind: 'retry_upload' | 'copy_link' | 'navigate' | 'dismiss';
  payload?: Record<string, unknown>;
}

export interface ActivityItem {
  id: string;
  type: ActivityType;
  title: string;
  description?: string;
  createdAt: string;
  read: boolean;
  action?: ActivityAction;
}

interface ActivityState {
  items: ActivityItem[];
  addActivity: (item: Omit<ActivityItem, 'id' | 'createdAt' | 'read'>) => void;
  markRead: (id: string) => void;
  markAllRead: () => void;
  clear: () => void;
  removeItem: (id: string) => void;
}

const STORAGE_KEY = 'ds-activity-store';

function safeJsonParse(json: string | null, fallback: unknown): unknown {
  if (!json) return fallback;
  try {
    return JSON.parse(json);
  } catch {
    return fallback;
  }
}

const createLocalStorage = (): StateStorage => ({
  getItem: (name: string): string | null => {
    if (typeof window === 'undefined') return null;
    const item = window.localStorage.getItem(name);
    return safeJsonParse(item, null) as string | null;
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

export const useActivityStore = create<ActivityState>()(
  persist(
    (set, get) => ({
      items: [],

      addActivity: (item) => {
        const newItem: ActivityItem = {
          ...item,
          id: `activity-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
          createdAt: new Date().toISOString(),
          read: false,
        };
        set((state) => ({
          items: [newItem, ...state.items].slice(0, 100),
        }));
      },

      markRead: (id) => {
        set((state) => ({
          items: state.items.map((item) =>
            item.id === id ? { ...item, read: true } : item
          ),
        }));
      },

      markAllRead: () => {
        set((state) => ({
          items: state.items.map((item) => ({ ...item, read: true })),
        }));
      },

      clear: () => {
        set({ items: [] });
      },

      removeItem: (id) => {
        set((state) => ({
          items: state.items.filter((item) => item.id !== id),
        }));
      },
    }),
    {
      name: STORAGE_KEY,
      storage: createJSONStorage(() => createLocalStorage()),
    }
  )
);

export const selectUnreadCount = (state: ActivityState): number =>
  state.items.filter((item) => !item.read).length;
