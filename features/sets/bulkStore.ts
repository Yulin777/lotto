import { create } from 'zustand';
import type { FilterConfig, FilteredSet } from './types';

interface BulkState {
  sets: FilteredSet[];
  filterConfig: FilterConfig | null;
  setSets: (sets: FilteredSet[], config: FilterConfig) => void;
  clear: () => void;
}

export const useBulkStore = create<BulkState>()((set) => ({
  sets: [],
  filterConfig: null,
  setSets: (newSets, config) => set({ sets: newSets, filterConfig: config }),
  clear: () => set({ sets: [], filterConfig: null }),
}));
