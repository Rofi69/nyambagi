import { BehaviorSubject, combineLatest, Observable, of } from 'rxjs';
import {
  debounceTime,
  distinctUntilChanged,
  map,
  shareReplay,
  switchMap,
} from 'rxjs/operators';

import { SandboxStorageService } from '@/services/storage/sandbox-storage';
import type { FoodCategory, FoodListing } from '@/types/food-listing';

const FOOD_CACHE_KEY = 'nyambagi_food_listings';
const SEARCH_DEBOUNCE_MS = 150;

export type FoodCategoryFilter = 'Semua' | FoodCategory;

export interface OfflineFoodState {
  listings: FoodListing[];
  source: 'empty' | 'sandbox-cache' | 'live';
  cachedAt: number | null;
  isStale: boolean;
}

function filterFoodListings(
  listings: FoodListing[],
  query: string,
  category: FoodCategoryFilter
): FoodListing[] {
  return listings.filter((item) => {
    const matchesCategory = category === 'Semua' || item.category === category;
    const matchesQuery =
      !query ||
      item.name.toLowerCase().includes(query) ||
      item.description.toLowerCase().includes(query) ||
      item.donorName.toLowerCase().includes(query);
    return matchesCategory && matchesQuery;
  });
}

/**
 * Pipeline RxJS Offline-First untuk daftar makanan surplus berbasis Scoped Storage.
 * Peran Anggota 3: Alur Data Asinkron (RxJS) & Scoped Storage (expo-file-system).
 */
class OfflineFoodPipelineService {
  private readonly state$ = new BehaviorSubject<OfflineFoodState>({
    listings: [],
    source: 'empty',
    cachedAt: null,
    isStale: false,
  });

  private readonly searchQuery$ = new BehaviorSubject<string>('');
  private readonly selectedCategory$ = new BehaviorSubject<FoodCategoryFilter>('Semua');

  public readonly foodState$: Observable<OfflineFoodState> = this.state$.pipe(
    distinctUntilChanged(
      (prev, curr) =>
        prev.source === curr.source &&
        prev.cachedAt === curr.cachedAt &&
        prev.isStale === curr.isStale &&
        prev.listings === curr.listings
    )
  );

  public readonly listings$: Observable<FoodListing[]> = this.foodState$.pipe(
    map((state) => state.listings)
  );

  private readonly normalizedQuery$: Observable<string> = this.searchQuery$.pipe(
    map((query) => query.trim().toLowerCase()),
    distinctUntilChanged(),
    switchMap((query) =>
      query.length === 0 ? of(query) : of(query).pipe(debounceTime(SEARCH_DEBOUNCE_MS))
    )
  );

  private readonly categoryFilter$: Observable<FoodCategoryFilter> =
    this.selectedCategory$.pipe(distinctUntilChanged());

  public readonly filteredListings$: Observable<FoodListing[]> = combineLatest([
    this.listings$,
    this.normalizedQuery$,
    this.categoryFilter$,
  ]).pipe(
    map(([listings, query, category]) => filterFoodListings(listings, query, category)),
    shareReplay({ bufferSize: 1, refCount: true })
  );

  /**
   * Memperbarui query pencarian pada RxJS search pipeline.
   */
  public setSearchQuery(query: string): void {
    this.searchQuery$.next(query);
  }

  /**
   * Memperbarui filter kategori pada RxJS search pipeline.
   */
  public setSelectedCategory(category: FoodCategoryFilter): void {
    this.selectedCategory$.next(category);
  }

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

  /**
   * Menambah atau memperbarui satu item makanan dari event realtime.
   */
  public async upsertListing(item: FoodListing): Promise<void> {
    const current = this.state$.getValue();
    const existingIndex = current.listings.findIndex(({ id }) => id === item.id);
    const nextListings =
      existingIndex === -1
        ? [item, ...current.listings]
        : current.listings.map((existing, index) =>
            index === existingIndex ? item : existing
          );

    await SandboxStorageService.writeCache(FOOD_CACHE_KEY, nextListings);
    this.state$.next({
      listings: nextListings,
      source: 'live',
      cachedAt: Date.now(),
      isStale: false,
    });
  }

  /**
   * Menghapus satu item makanan berdasarkan ID dari event realtime.
   */
  public async removeListing(id: string): Promise<void> {
    const current = this.state$.getValue();
    const nextListings = current.listings.filter((item) => item.id !== id);
    if (nextListings.length === current.listings.length) return;

    await SandboxStorageService.writeCache(FOOD_CACHE_KEY, nextListings);
    this.state$.next({
      listings: nextListings,
      source: current.source === 'empty' ? 'live' : current.source,
      cachedAt: Date.now(),
      isStale: false,
    });
  }
}

export const offlineFoodPipeline = new OfflineFoodPipelineService();
