import { BehaviorSubject, combineLatest, defer, Observable } from 'rxjs';
import {
  debounceTime,
  distinctUntilChanged,
  map,
  shareReplay,
  startWith,
  switchMap,
} from 'rxjs/operators';

import { SandboxStorageService } from '@/services/storage/sandbox-storage';
import type { FoodCategory, FoodListing } from '@/types/food-listing';

export const FOOD_CACHE_KEY = 'nyambagi_food_listings';
const SEARCH_DEBOUNCE_MS = 300;

export type FoodCategoryFilter = 'Semua' | FoodCategory;

export interface FoodSearchCriteria {
  query: string;
  category: FoodCategoryFilter;
}

export interface OfflineFoodState {
  listings: FoodListing[];
  source: 'empty' | 'sandbox-cache' | 'live';
  cachedAt: number | null;
  isStale: boolean;
}

function normalizeQuery(query: string): string {
  return query.trim().toLowerCase();
}

function filterFoodListings(
  listings: FoodListing[],
  query: string,
  category: FoodCategoryFilter
): FoodListing[] {
  const normalized = normalizeQuery(query);

  return listings.filter((item) => {
    const matchesCategory = category === 'Semua' || item.category === category;
    const matchesQuery =
      !normalized ||
      item.name.toLowerCase().includes(normalized) ||
      item.description.toLowerCase().includes(normalized) ||
      item.donorName.toLowerCase().includes(normalized) ||
      item.pickupArea.toLowerCase().includes(normalized);

    return matchesCategory && matchesQuery;
  });
}

/**
 * Pipeline RxJS Offline-First & Search/Filter untuk daftar makanan surplus berbasis Scoped Storage.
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

  private readonly debouncedQuery$: Observable<string> = defer(() => {
    const initialQuery = normalizeQuery(this.searchQuery$.getValue());
    return this.searchQuery$.pipe(
      map(normalizeQuery),
      debounceTime(SEARCH_DEBOUNCE_MS),
      startWith(initialQuery),
      distinctUntilChanged()
    );
  });

  private readonly categoryFilter$: Observable<FoodCategoryFilter> =
    this.selectedCategory$.pipe(distinctUntilChanged());

  public readonly searchCriteria$: Observable<FoodSearchCriteria> = combineLatest([
    this.debouncedQuery$,
    this.categoryFilter$,
  ]).pipe(
    map(([query, category]): FoodSearchCriteria => ({ query, category })),
    distinctUntilChanged(
      (prev, curr) => prev.query === curr.query && prev.category === curr.category
    )
  );

  /**
   * Stream hasil filter reaktif berbasis RxJS (`debounceTime(300)`, `distinctUntilChanged`, `switchMap`).
   */
  public readonly filteredListings$: Observable<FoodListing[]> =
    this.searchCriteria$.pipe(
      switchMap(({ query, category }) =>
        this.listings$.pipe(
          map((listings) => filterFoodListings(listings, query, category))
        )
      ),
      shareReplay({ bufferSize: 1, refCount: true })
    );

  /**
   * Memperbarui query pencarian teks pada pipeline RxJS (diterapkan dengan debounce 300ms).
   */
  public setSearchQuery(query: string): void {
    this.searchQuery$.next(query);
  }

  /**
   * Memperbarui filter kategori makanan pada pipeline RxJS.
   */
  public setSelectedCategory(category: FoodCategoryFilter): void {
    this.selectedCategory$.next(category);
  }

  /**
   * Memperbarui query pencarian dan kategori secara bersamaan.
   */
  public setSearchFilters(query: string, category: FoodCategoryFilter): void {
    this.searchQuery$.next(query);
    this.selectedCategory$.next(category);
  }

  /**
   * Mengatur ulang query teks dan kategori ke kondisi awal.
   */
  public resetSearchFilters(): void {
    this.searchQuery$.next('');
    this.selectedCategory$.next('Semua');
  }

  /**
   * Mengembalikan snapshot daftar makanan saat ini secara sinkron.
   */
  public getCurrentListings(): FoodListing[] {
    return this.state$.getValue().listings;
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
   * Menambah atau memperbarui satu item makanan lalu menyimpannya ke Scoped Storage.
   */
  public async upsertListing(item: FoodListing): Promise<OfflineFoodState> {
    const current = this.state$.getValue();
    const existingIndex = current.listings.findIndex(({ id }) => id === item.id);
    const nextListings =
      existingIndex === -1
        ? [item, ...current.listings]
        : current.listings.map((existing, index) =>
            index === existingIndex ? item : existing
          );

    await SandboxStorageService.writeCache(FOOD_CACHE_KEY, nextListings);
    const nextState: OfflineFoodState = {
      listings: nextListings,
      source: 'live',
      cachedAt: Date.now(),
      isStale: false,
    };
    this.state$.next(nextState);
    return nextState;
  }

  /**
   * Menghapus satu item makanan berdasarkan ID lalu menyimpannya ke Scoped Storage.
   */
  public async removeListing(id: string): Promise<OfflineFoodState> {
    const current = this.state$.getValue();
    const nextListings = current.listings.filter((item) => item.id !== id);
    if (nextListings.length === current.listings.length) {
      return current;
    }

    await SandboxStorageService.writeCache(FOOD_CACHE_KEY, nextListings);
    const nextState: OfflineFoodState = {
      listings: nextListings,
      source: current.source === 'empty' ? 'live' : current.source,
      cachedAt: Date.now(),
      isStale: false,
    };
    this.state$.next(nextState);
    return nextState;
  }
}

export const offlineFoodPipeline = new OfflineFoodPipelineService();
