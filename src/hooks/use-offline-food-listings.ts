import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { MOCK_FOOD_LISTINGS } from '@/constants/mock-food-items';
import { realtimeFoodStream } from '@/services/realtime/realtime-food-stream';
import {
  offlineFoodPipeline,
  type FoodCategoryFilter,
  type OfflineFoodState,
} from '@/services/storage/offline-food-pipeline';
import { useInventoryStore } from '@/stores/inventory-store';
import { useNetworkStore } from '@/stores/network-store';
import type { Coordinates } from '@/types/coordinates';
import type { FoodListing } from '@/types/food-listing';
import { calculateHaversineDistance } from '@/utils/spatial/haversine';

export type CategoryFilter = FoodCategoryFilter;

interface UseOfflineFoodListingsOptions {
  recipientCoordinates: Coordinates | null;
  searchQuery: string;
  selectedCategory: CategoryFilter;
}

interface UseOfflineFoodListingsResult {
  filteredItems: FoodListing[];
  offlineState: OfflineFoodState;
  /** Memaksa reload data dan menyimpan ulang ke sandbox cache (pull-to-refresh / retry). */
  refresh: () => Promise<void>;
}

/**
 * Hook optimized untuk daftar makanan offline-first.
 *
 * - Menghubungkan `searchQuery` & `selectedCategory` ke RxJS search pipeline (`offlineFoodPipeline`).
 * - Subscribe ke `realtimeFoodStream` dan meneruskan event ke `useInventoryStore` / `useNetworkStore`.
 * - Seluruh subscription RxJS dibersihkan via `unsubscribe()` pada cleanup effect.
 * - `useMemo` pada jarak Haversine + sort dan `useCallback` pada `refresh` (60 FPS Mandate).
 *
 * Peran Anggota 2: Optimasi Render (React.memo, useMemo, useCallback) & 16-ms Mandate.
 */
export function useOfflineFoodListings({
  recipientCoordinates,
  searchQuery,
  selectedCategory,
}: UseOfflineFoodListingsOptions): UseOfflineFoodListingsResult {
  const [offlineState, setOfflineState] = useState<OfflineFoodState>({
    listings: [],
    source: 'empty',
    cachedAt: null,
    isStale: false,
  });
  const [pipelineItems, setPipelineItems] = useState<FoodListing[]>([]);
  const isMountedRef = useRef(true);

  // Sinkronkan filter pencarian & kategori ke RxJS search pipeline.
  useEffect(() => {
    offlineFoodPipeline.setSearchQuery(searchQuery);
  }, [searchQuery]);

  useEffect(() => {
    offlineFoodPipeline.setSelectedCategory(selectedCategory);
  }, [selectedCategory]);

  // Hydrate dari sandbox cache saat mount, lalu seed data mock jika cache kosong,
  // serta subscribe ke state pipeline, hasil pencarian RxJS, dan stream realtime.
  useEffect(() => {
    let active = true;
    isMountedRef.current = true;

    const foodStateSub = offlineFoodPipeline.foodState$.subscribe({
      next: (state) => {
        if (active && isMountedRef.current) {
          setOfflineState(state);
        }
      },
      error: (err: unknown) => {
        if (!active || !isMountedRef.current) return;
        const networkStore = useNetworkStore.getState();
        networkStore.setOnline(false);
        networkStore.setSyncError(
          err instanceof Error ? err.message : 'Stream status cache mengalami gangguan.'
        );
      },
    });

    const filteredSub = offlineFoodPipeline.filteredListings$.subscribe({
      next: (items) => {
        if (active && isMountedRef.current) {
          setPipelineItems(items);
        }
      },
      error: (err: unknown) => {
        if (!active || !isMountedRef.current) return;
        useNetworkStore
          .getState()
          .setSyncError(
            err instanceof Error ? err.message : 'Stream filter makanan mengalami gangguan.'
          );
      },
    });

    const realtimeSub = realtimeFoodStream.events$.subscribe({
      next: (event) => {
        if (!active || !isMountedRef.current) return;

        const inventoryStore = useInventoryStore.getState();
        const networkStore = useNetworkStore.getState();

        switch (event.type) {
          case 'UPSERT_LISTING':
            inventoryStore.upsertListing(event.payload);
            networkStore.markSynced(event.timestamp);
            void offlineFoodPipeline.upsertListing(event.payload).catch((error) => {
              if (!active || !isMountedRef.current) return;
              networkStore.setSyncError(
                error instanceof Error ? error.message : 'Gagal memperbarui cache makanan.'
              );
            });
            break;
          case 'REMOVE_LISTING':
            inventoryStore.removeListing(event.payload.id);
            networkStore.markSynced(event.timestamp);
            void offlineFoodPipeline.removeListing(event.payload.id).catch((error) => {
              if (!active || !isMountedRef.current) return;
              networkStore.setSyncError(
                error instanceof Error ? error.message : 'Gagal menghapus data dari cache.'
              );
            });
            break;
          case 'SYNC_STATUS':
            networkStore.setOnline(event.payload.isOnline);
            if (event.payload.error) {
              networkStore.setSyncError(event.payload.error);
            } else if (event.payload.isOnline) {
              networkStore.markSynced(event.timestamp);
            } else {
              networkStore.resetSyncState();
            }
            break;
        }
      },
      error: (err: unknown) => {
        if (!active || !isMountedRef.current) return;
        const networkStore = useNetworkStore.getState();
        networkStore.setOnline(false);
        networkStore.setSyncError(
          err instanceof Error ? err.message : 'Stream pembaruan real-time mengalami gangguan.'
        );
      },
    });

    void offlineFoodPipeline
      .hydrateFromSandbox()
      .then(async (state) => {
        if (!active || !isMountedRef.current) return;
        if (state.source === 'empty') {
          await offlineFoodPipeline.publishLiveListings(MOCK_FOOD_LISTINGS);
          if (!active || !isMountedRef.current) return;
          useInventoryStore.getState().replaceInventory(MOCK_FOOD_LISTINGS);
          useNetworkStore.getState().markSynced();
        } else {
          useInventoryStore.getState().replaceInventory(state.listings);
        }
      })
      .catch((error) => {
        if (!active || !isMountedRef.current) return;
        useNetworkStore.getState().setOnline(false);
        useNetworkStore
          .getState()
          .setSyncError(
            error instanceof Error ? error.message : 'Gagal memuat data makanan offline.'
          );
      });

    return () => {
      active = false;
      isMountedRef.current = false;
      foodStateSub.unsubscribe();
      filteredSub.unsubscribe();
      realtimeSub.unsubscribe();
    };
  }, []);

  /**
   * Kalkulasi jarak Haversine + pengurutan dilakukan lewat useMemo:
   * filtering kategori & query sudah diproses oleh RxJS search pipeline.
   */
  const filteredItems = useMemo<FoodListing[]>(() => {
    const withDistance = pipelineItems.map((item) => {
      const distanceKm = recipientCoordinates
        ? calculateHaversineDistance(recipientCoordinates, item.location)
        : item.distanceKm;
      return { ...item, distanceKm };
    });

    return withDistance.sort((a, b) => a.distanceKm - b.distanceKm);
  }, [pipelineItems, recipientCoordinates]);

  const refresh = useCallback(async () => {
    if (!isMountedRef.current) return;
    const networkStore = useNetworkStore.getState();
    networkStore.setSyncing();
    try {
      // Dalam skenario produksi: fetch API lalu publishLiveListings + update store.
      await offlineFoodPipeline.publishLiveListings(MOCK_FOOD_LISTINGS);
      if (!isMountedRef.current) return;
      useInventoryStore.getState().replaceInventory(MOCK_FOOD_LISTINGS);
      networkStore.markSynced();
    } catch (error) {
      if (!isMountedRef.current) return;
      networkStore.setOnline(false);
      networkStore.setSyncError(
        error instanceof Error ? error.message : 'Gagal menyinkronkan data makanan.'
      );
      try {
        await offlineFoodPipeline.hydrateFromSandbox();
      } catch (hydrateError) {
        console.error('Gagal memulihkan fallback cache offline saat refresh.', hydrateError);
      }
    }
  }, []);

  return { filteredItems, offlineState, refresh };
}
