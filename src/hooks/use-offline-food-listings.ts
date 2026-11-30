import { useCallback, useEffect, useMemo, useState } from 'react';

import { MOCK_FOOD_LISTINGS } from '@/constants/mock-food-items';
import { offlineFoodPipeline, type OfflineFoodState } from '@/services/storage/offline-food-pipeline';
import type { Coordinates } from '@/types/coordinates';
import type { FoodCategory, FoodListing } from '@/types/food-listing';
import { calculateHaversineDistance } from '@/utils/spatial/haversine';

export type CategoryFilter = 'Semua' | FoodCategory;

interface UseOfflineFoodListingsOptions {
  recipientCoordinates: Coordinates | null;
  searchQuery: string;
  selectedCategory: CategoryFilter;
}

interface UseOfflineFoodListingsResult {
  filteredItems: FoodListing[];
  offlineState: OfflineFoodState;
  /** Memaksa reload dari sandbox cache (mis. saat pull-to-refresh). */
  refresh: () => Promise<void>;
}

/**
 * Hook optimized untuk daftar makanan offline-first.
 *
 * - Subscribe ke RxJS pipeline (`offlineFoodPipeline`) tanpa re-mount.
 * - `useMemo` pada filter+sort agar tidak re-komputasi saat state tidak relevan berubah.
 * - `useCallback` pada `refresh` agar referensi stabil (tidak memicu re-render FlatList).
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

  // Hydrate dari sandbox cache saat mount, lalu seed data mock jika cache kosong,
  // kemudian subscribe ke stream RxJS secara reaktif.
  useEffect(() => {
    let active = true;

    void offlineFoodPipeline.hydrateFromSandbox().then((state) => {
      if (!active) return;
      // Jika cache kosong, seed dari mock (representasi data live)
      if (state.source === 'empty') {
        offlineFoodPipeline.publishLiveListings(MOCK_FOOD_LISTINGS).catch(() => {
          // ignore — pipeline akan tetap memakai data lama
        });
      }
    });

    const sub = offlineFoodPipeline.foodState$.subscribe((state) => {
      if (active) {
        setOfflineState(state);
      }
    });

    return () => {
      active = false;
      sub.unsubscribe();
    };
  }, []);

  /**
   * Filter + sort dilakukan lewat useMemo:
   * hanya re-komputasi saat listings, koordinat, query, atau kategori berubah.
   * Mencegah kerja CPU redundan di dalam render cycle (16-ms Mandate).
   */
  const filteredItems = useMemo<FoodListing[]>(() => {
    const query = searchQuery.toLowerCase().trim();

    const withDistance = offlineState.listings.map((item) => {
      const distanceKm = recipientCoordinates
        ? calculateHaversineDistance(recipientCoordinates, item.location)
        : item.distanceKm;
      return { ...item, distanceKm };
    });

    return withDistance
      .filter((item) => {
        const matchesCategory =
          selectedCategory === 'Semua' || item.category === selectedCategory;
        const matchesQuery =
          !query ||
          item.name.toLowerCase().includes(query) ||
          item.description.toLowerCase().includes(query) ||
          item.donorName.toLowerCase().includes(query);
        return matchesCategory && matchesQuery;
      })
      .sort((a, b) => a.distanceKm - b.distanceKm);
  }, [offlineState.listings, recipientCoordinates, searchQuery, selectedCategory]);

  const refresh = useCallback(async () => {
    // Re-seed dari mock (dalam skenario nyata: fetch dari API kemudian publishLiveListings)
    await offlineFoodPipeline.publishLiveListings(MOCK_FOOD_LISTINGS);
  }, []);

  return { filteredItems, offlineState, refresh };
}
