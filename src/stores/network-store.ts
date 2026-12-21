import { create } from 'zustand';

export type SyncStatus = 'idle' | 'syncing' | 'synced' | 'error';

interface NetworkStore {
  isOnline: boolean;
  syncStatus: SyncStatus;
  syncError: string | null;
  lastSyncedAt: number | null;
  setOnline: (isOnline: boolean) => void;
  setSyncing: () => void;
  markSynced: (timestamp?: number) => void;
  setSyncError: (error: string | null) => void;
  resetSyncState: () => void;
}

export const useNetworkStore = create<NetworkStore>((set) => ({
  isOnline: true,
  syncStatus: 'idle',
  syncError: null,
  lastSyncedAt: null,
  setOnline: (isOnline) => set({ isOnline }),
  setSyncing: () => set({ syncStatus: 'syncing', syncError: null }),
  markSynced: (timestamp = Date.now()) =>
    set({
      isOnline: true,
      syncStatus: 'synced',
      syncError: null,
      lastSyncedAt: timestamp,
    }),
  setSyncError: (error) =>
    set({
      syncStatus: error ? 'error' : 'idle',
      syncError: error,
    }),
  resetSyncState: () =>
    set({
      syncStatus: 'idle',
      syncError: null,
    }),
}));
