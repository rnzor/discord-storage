import { create } from 'zustand';

interface CommandState {
  isOpen: boolean;
  query: string;
  selectedIndex: number;
  open: () => void;
  close: () => void;
  toggle: () => void;
  setQuery: (query: string) => void;
  setSelectedIndex: (index: number) => void;
  reset: () => void;
}

export const useCommandStore = create<CommandState>((set) => ({
  isOpen: false,
  query: '',
  selectedIndex: 0,

  open: () => set({ isOpen: true, selectedIndex: 0, query: '' }),
  close: () => set({ isOpen: false, query: '', selectedIndex: 0 }),
  toggle: () => set((state) => ({ isOpen: !state.isOpen, selectedIndex: 0, query: '' })),
  setQuery: (query) => set({ query, selectedIndex: 0 }),
  setSelectedIndex: (index) => set({ selectedIndex: index }),
  reset: () => set({ query: '', selectedIndex: 0 }),
}));
