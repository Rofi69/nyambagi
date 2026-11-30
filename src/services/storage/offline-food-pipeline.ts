import { BehaviorSubject, Observable } from 'rxjs';
import { distinctUntilChanged, map } from 'rxjs/operators';

import { SandboxStorageService } from '@/services/storage/sandbox-storage';
import type { FoodListing } from '@/types/food-listing';

const FOOD_CACHE_KEY = 'nyambagi_food_listings';

export interface OfflineFoodState {
  listings: FoodListing[];
  source: 'empty' | 'sandbox-cache' | 'live';
  cachedAt: number | null;
  isStale: boolean;
}

/**
 * Pipeline RxJS Offline-First untuk daftar makanan surplus berbasis Scoped Storage.
 * Peran Anggota 3: Alur Data Asinkron (RxJS) & Scoped Storage (expo-file-system).
 */
class OfflineFoodPipelineService {
  private state$ = new BehaviorSubject<OfflineFoodState>({
    listings: [],
    source: 'empty',
    cachedAt: null,
    isStale: false,
  });

  public readonly foodState$: Observable<OfflineFoodState> = this.state$.pipe(
    distinctUntilChanged(
      (prev, curr) =>
        prev.source === curr.source &&
        prev.cachedAt === curr.cachedAt &&
        prev.listings.length === curr.listings.length
    )
  );

  public readonly listings$: Observable<FoodListing[]> = this.foodState$.pipe(
    map((state) => state.listings)
  );

  /**
   * Memuat cache lokal dari `documentDirectory` terlebih dahulu (Offline-First).
   */
  public async hydrateFromSandbox(): Promise<OfflineFoodState> {
    const cached = await SandboxStorageService.readCache<FoodListing[]>(
      FOOD_CACHE_KEY
    );

    if (!cached) {
      return this.state$.getValue();
    }

    const nextState: OfflineFoodState = {
      listings: cached.data,
      source: 'sandbox-cache',
      cachedAt: cached.cachedAt,
      isStale: cached.isStale,
    };
    this.state$.next(nextState);
    return nextState;
  }

  /**
   * Memperbarui daftar makanan terbaru sekaligus menyimpannya ke Scoped Storage.
   */
  public async publishLiveListings(listings: FoodListing[]): Promise<void> {
    await SandboxStorageService.writeCache(FOOD_CACHE_KEY, listings);
    this.state$.next({
      listings,
      source: 'live',
      cachedAt: Date.now(),
      isStale: false,
    });
  }
}

export const offlineFoodPipeline = new OfflineFoodPipelineService();
