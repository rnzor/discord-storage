import { create } from 'zustand';
import { api } from '../services/api';
import { Device, SyncStats } from '../types';

interface SyncState {
  devices: Device[];
  stats: SyncStats | null;
  loading: boolean;
  error: string | null;
  
  // Actions
  fetchDevices: () => Promise<void>;
  fetchStats: () => Promise<void>;
  refresh: () => Promise<void>;
}

export const useSyncStore = create<SyncState>((set, get) => ({
  devices: [],
  stats: null,
  loading: false,
  error: null,

  fetchDevices: async () => {
    set({ loading: true, error: null });
    try {
      const { data } = await api.get('/devices');
      if (data.success) {
        set({ devices: data.devices });
      } else {
        // If API returns success: false, treat as empty or specific error
        set({ devices: [] }); 
      }
    } catch (err: any) {
      // Graceful degradation: If endpoint missing (404) or failed, show empty state
      console.warn('Sync Agent API not available or failed:', err);
      set({ devices: [] }); 
      // We don't set global 'error' string to avoid blocking the UI with a big error message.
      // The UI will show "No devices connected" which is appropriate.
    } finally {
      set({ loading: false });
    }
  },

  fetchStats: async () => {
    try {
      const { data } = await api.get('/sync/stats');
      if (data.success) {
        set({ stats: data.stats });
      }
    } catch (err) {
      // Silently fail for stats
      set({ stats: null });
    }
  },

  refresh: async () => {
    await Promise.all([get().fetchDevices(), get().fetchStats()]);
  }
}));