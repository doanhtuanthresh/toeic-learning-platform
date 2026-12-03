import { create } from 'zustand';

interface CacheEntry {
  data: any;
  updatedAt: number;
}

interface DataCacheState {
  entries: Record<string, CacheEntry>;
  setEntry: (key: string, data: any) => void;
  getEntry: <T = any>(key: string) => T | null;
  isFresh: (key: string, ttlMs?: number) => boolean;
  invalidate: (keys: string[]) => void;
  clearAll: () => void;
}

export const useDataCacheStore = create<DataCacheState>((set, get) => ({
  entries: {},

  setEntry: (key, data) =>
    set((state) => ({
      entries: {
        ...state.entries,
        [key]: { data, updatedAt: Date.now() },
      },
    })),

  getEntry: <T = any>(key: string): T | null => {
    return (get().entries[key]?.data as T) ?? null;
  },

  isFresh: (key: string, ttlMs = 60_000): boolean => {
    const entry = get().entries[key];
    if (!entry) return false;
    return Date.now() - entry.updatedAt < ttlMs;
  },

  invalidate: (keys) =>
    set((state) => {
      const next = { ...state.entries };
      for (const k of keys) {
        delete next[k];
      }
      return { entries: next };
    }),

  clearAll: () => set({ entries: {} }),
}));
