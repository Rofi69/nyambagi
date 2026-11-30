import { create } from 'zustand';

import type { Coordinates } from '@/types/coordinates';

interface LocationStore {
  coordinates: Coordinates | null;
  setCoordinates: (coordinates: Coordinates) => void;
}

export const useLocationStore = create<LocationStore>((set) => ({
  coordinates: null,
  setCoordinates: (coordinates) => set({ coordinates }),
}));
