import { create } from 'zustand';

import {
  readSecureSession,
  removeSecureSession,
  writeSecureSession,
} from '@/services/secure-session';
import {
  deleteSecureItem,
  getSecureItem,
  SECURE_STORAGE_KEYS,
  setSecureItem,
} from '@/services/secure-storage';
import type { AuthSession } from '@/types/auth';

type HydrationStatus = 'idle' | 'loading' | 'ready' | 'error';

interface AuthStore {
  session: AuthSession | null;
  recipientNik: string | null;
  hydrationStatus: HydrationStatus;
  hydrationError: string | null;
  hydrateSession: () => Promise<void>;
  saveSession: (session: AuthSession) => Promise<void>;
  clearSession: () => Promise<void>;
  saveRecipientNik: (nik: string) => Promise<void>;
  clearRecipientNik: () => Promise<void>;
}

function isRecipientNik(value: string): boolean {
  return /^\d{16}$/.test(value);
}

export const useAuthStore = create<AuthStore>((set) => ({
  session: null,
  recipientNik: null,
  hydrationStatus: 'idle',
  hydrationError: null,
  hydrateSession: async () => {
    set({ hydrationStatus: 'loading', hydrationError: null });
    try {
      const [session, recipientNik] = await Promise.all([
        readSecureSession(),
        getSecureItem(SECURE_STORAGE_KEYS.recipientNik),
      ]);
      if (recipientNik !== null && !isRecipientNik(recipientNik)) {
        throw new Error('The saved recipient NIK has an invalid format.');
      }
      set({ session, recipientNik, hydrationStatus: 'ready' });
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
    await Promise.all([
      removeSecureSession(),
      deleteSecureItem(SECURE_STORAGE_KEYS.recipientNik),
    ]);
    set({
      session: null,
      recipientNik: null,
      hydrationStatus: 'ready',
      hydrationError: null,
    });
  },
  saveRecipientNik: async (nik) => {
    if (!isRecipientNik(nik)) {
      throw new TypeError('Recipient NIK must contain exactly 16 digits.');
    }

    await setSecureItem(SECURE_STORAGE_KEYS.recipientNik, nik);
    set({ recipientNik: nik, hydrationStatus: 'ready', hydrationError: null });
  },
  clearRecipientNik: async () => {
    await deleteSecureItem(SECURE_STORAGE_KEYS.recipientNik);
    set({ recipientNik: null });
  },
}));
