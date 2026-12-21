<<<<<<< Updated upstream
import { BehaviorSubject, combineLatest, Observable, of } from 'rxjs';
=======
import { BehaviorSubject, combineLatest, defer, Observable } from 'rxjs';
>>>>>>> Stashed changes
import {
  debounceTime,
  distinctUntilChanged,
  map,
  shareReplay,
<<<<<<< Updated upstream
=======
  startWith,
>>>>>>> Stashed changes
  switchMap,
} from 'rxjs/operators';

import { SandboxStorageService } from '@/services/storage/sandbox-storage';
import type { FoodCategory, FoodListing } from '@/types/food-listing';

<<<<<<< Updated upstream
const FOOD_CACHE_KEY = 'nyambagi_food_listings';
const SEARCH_DEBOUNCE_MS = 150;

export type FoodCategoryFilter = 'Semua' | FoodCategory;
=======
export const FOOD_CACHE_KEY = 'nyambagi_food_listings';
const SEARCH_DEBOUNCE_MS = 300;

export type FoodCategoryFilter = 'Semua' | FoodCategory;

export interface FoodSearchCriteria {
  query: string;
  category: FoodCategoryFilter;
}
>>>>>>> Stashed changes

export interface OfflineFoodState {
  listings: FoodListing[];
  source: 'empty' | 'sandbox-cache' | 'live';
  cachedAt: number | null;
  isStale: boolean;
}

<<<<<<< Updated upstream
=======
function normalizeQuery(query: string): string {
  return query.trim().toLowerCase();
}

>>>>>>> Stashed changes
function filterFoodListings(
  listings: FoodListing[],
  query: string,
  category: FoodCategoryFilter
): FoodListing[] {
<<<<<<< Updated upstream
  return listings.filter((item) => {
    const matchesCategory = category === 'Semua' || item.category === category;
    const matchesQuery =
      !query ||
      item.name.toLowerCase().includes(query) ||
      item.description.toLowerCase().includes(query) ||
      item.donorName.toLowerCase().includes(query);
=======
  const normalized = normalizeQuery(query);

  return listings.filter((item) => {
    const matchesCategory = category === 'Semua' || item.category === category;
    const matchesQuery =
      !normalized ||
      item.name.toLowerCase().includes(normalized) ||
      item.description.toLowerCase().includes(normalized) ||
      item.donorName.toLowerCase().includes(normalized) ||
      item.pickupArea.toLowerCase().includes(normalized);

>>>>>>> Stashed changes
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

<<<<<<< Updated upstream
  private readonly normalizedQuery$: Observable<string> = this.searchQuery$.pipe(
    map((query) => query.trim().toLowerCase()),
    distinctUntilChanged(),
    switchMap((query) =>
      query.length === 0 ? of(query) : of(query).pipe(debounceTime(SEARCH_DEBOUNCE_MS))
    )
  );
=======
  private readonly debouncedQuery$: Observable<string> = defer(() => {
    const initialQuery = normalizeQuery(this.searchQuery$.getValue());
    return this.searchQuery$.pipe(
      map(normalizeQuery),
      debounceTime(SEARCH_DEBOUNCE_MS),
      startWith(initialQuery),
      distinctUntilChanged()
    );
  });
>>>>>>> Stashed changes

  private readonly categoryFilter$: Observable<FoodCategoryFilter> =
    this.selectedCategory$.pipe(distinctUntilChanged());

<<<<<<< Updated upstream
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
=======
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
>>>>>>> Stashed changes
   */
  public setSearchQuery(query: string): void {
    this.searchQuery$.next(query);
  }

  /**
<<<<<<< Updated upstream
   * Memperbarui filter kategori pada RxJS search pipeline.
=======
   * Memperbarui filter kategori makanan pada pipeline RxJS.
>>>>>>> Stashed changes
   */
  public setSelectedCategory(category: FoodCategoryFilter): void {
    this.selectedCategory$.next(category);
  }

<<<<<<< Updated upstream
=======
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

>>>>>>> Stashed changes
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
<<<<<<< Updated upstream
   * Menambah atau memperbarui satu item makanan dari event realtime.
   */
  public async upsertListing(item: FoodListing): Promise<void> {
=======
   * Menambah atau memperbarui satu item makanan lalu menyimpannya ke Scoped Storage.
   */
  public async upsertListing(item: FoodListing): Promise<OfflineFoodState> {
>>>>>>> Stashed changes
    const current = this.state$.getValue();
    const existingIndex = current.listings.findIndex(({ id }) => id === item.id);
    const nextListings =
      existingIndex === -1
        ? [item, ...current.listings]
        : current.listings.map((existing, index) =>
            index === existingIndex ? item : existing
          );

    await SandboxStorageService.writeCache(FOOD_CACHE_KEY, nextListings);
<<<<<<< Updated upstream
    this.state$.next({
=======
    const nextState: OfflineFoodState = {
>>>>>>> Stashed changes
      listings: nextListings,
      source: 'live',
      cachedAt: Date.now(),
      isStale: false,
<<<<<<< Updated upstream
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
=======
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
>>>>>>> Stashed changes
      listings: nextListings,
      source: current.source === 'empty' ? 'live' : current.source,
      cachedAt: Date.now(),
      isStale: false,
<<<<<<< Updated upstream
    });
=======
    };
    this.state$.next(nextState);
    return nextState;
>>>>>>> Stashed changes
  }
}

export const offlineFoodPipeline = new OfflineFoodPipelineService();
