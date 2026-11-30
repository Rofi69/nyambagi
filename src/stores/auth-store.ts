import { create } from 'zustand';

import {
  readSecureSession,
  removeSecureSession,
  writeSecureSession,
} from '@/services/secure-session';
import type { AuthSession } from '@/types/auth';

type HydrationStatus = 'idle' | 'loading' | 'ready' | 'error';

interface AuthStore {
  session: AuthSession | null;
  hydrationStatus: HydrationStatus;
  hydrationError: string | null;
  hydrateSession: () => Promise<void>;
  saveSession: (session: AuthSession) => Promise<void>;
  clearSession: () => Promise<void>;
}

export const useAuthStore = create<AuthStore>((set) => ({
  session: null,
  hydrationStatus: 'idle',
  hydrationError: null,
  hydrateSession: async () => {
    set({ hydrationStatus: 'loading', hydrationError: null });
    try {
      const session = await readSecureSession();
      set({ session, hydrationStatus: 'ready' });
    } catch (error) {
      set({
        hydrationStatus: 'error',
        hydrationError:
          error instanceof Error ? error.message : 'Unable to restore the saved session.',
      });
      throw error;
    }
  },
  saveSession: async (session) => {
    await writeSecureSession(session);
    set({ session, hydrationStatus: 'ready', hydrationError: null });
  },
  clearSession: async () => {
    await removeSecureSession();
    set({ session: null, hydrationStatus: 'ready', hydrationError: null });
  },
}));
