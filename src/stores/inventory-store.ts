import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { MOCK_FOOD_LISTINGS } from '@/constants/mock-food-items';
import type { FoodListing } from '@/types/food-listing';

interface InventoryStore {
  items: FoodListing[];
  replaceInventory: (items: FoodListing[]) => void;
  upsertListing: (item: FoodListing) => void;
  removeListing: (id: string) => void;
}

export const useInventoryStore = create<InventoryStore>()(
  persist(
    (set) => ({
      items: MOCK_FOOD_LISTINGS,
      replaceInventory: (items) => set({ items }),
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
    }),
    {
      name: 'nyambagi.inventory.v1',
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (state) => ({ items: state.items }),
      skipHydration: Platform.OS === 'web' && typeof window === 'undefined',
      onRehydrateStorage: () => (_state, error) => {
        if (error) {
          console.error('Failed to restore the saved offline inventory.', error);
        }
      },
    }
  )
);
