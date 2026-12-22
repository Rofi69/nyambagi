import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { MOCK_FOOD_LISTINGS } from '@/constants/mock-food-items';
import type { FoodListing } from '@/types/food-listing';
import type { RealtimeListingEvent } from '@/types/sync';

interface InventoryStore {
  items: FoodListing[];
  persistenceError: string | null;
  replaceInventory: (items: FoodListing[]) => void;
  upsertListing: (item: FoodListing) => void;
  removeListing: (id: string) => void;
  applyRealtimeEvent: (event: RealtimeListingEvent) => void;
}

let updatePersistenceError: ((error: string | null) => void) | undefined;
let reportingPersistenceError = false;

function getErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function reportPersistenceError(error: unknown, operation = 'persist'): void {
  const message = getErrorMessage(error);
  console.error(`Failed to ${operation} the offline inventory.`, error);
  reportingPersistenceError = true;
  try {
    updatePersistenceError?.(message);
  } finally {
    reportingPersistenceError = false;
  }
}

const inventoryStorage = createJSONStorage(() => ({
  getItem: AsyncStorage.getItem.bind(AsyncStorage),
  setItem: async (key, value) => {
    if (reportingPersistenceError) return;

    try {
      await AsyncStorage.setItem(key, value);
      reportingPersistenceError = true;
      try {
        updatePersistenceError?.(null);
      } finally {
        reportingPersistenceError = false;
      }
    } catch (error) {
      reportPersistenceError(error);
    }
  },
  removeItem: AsyncStorage.removeItem.bind(AsyncStorage),
}));

export const useInventoryStore = create<InventoryStore>()(
  persist(
    (set, get) => {
      updatePersistenceError = (error) => {
        if (get().persistenceError !== error) {
          set({ persistenceError: error });
        }
      };

      return {
        items: MOCK_FOOD_LISTINGS,
        persistenceError: null,
        replaceInventory: (items) => set({ items: [...items] }),
        upsertListing: (item) =>
          set((state) => {
            const existingIndex = state.items.findIndex(({ id }) => id === item.id);
            if (existingIndex === -1) {
              return { items: [item, ...state.items] };
            }

            const items = [...state.items];
            items[existingIndex] = item;
            return { items };
          }),
        removeListing: (id) =>
          set((state) => ({
            items: state.items.filter((item) => item.id !== id),
          })),
        applyRealtimeEvent: (event) => {
          if (event.type === 'removed') {
            get().removeListing(event.item.id);
            return;
          }

          get().upsertListing(event.item);
        },
      };
    },
    {
      name: 'nyambagi.inventory.v1',
      storage: inventoryStorage,
      partialize: (state) => ({ items: state.items }),
      skipHydration: Platform.OS === 'web' && typeof window === 'undefined',
      onRehydrateStorage: () => (_state, error) => {
        if (error) {
          reportPersistenceError(error, 'restore');
        }
      },
    }
  )
);
