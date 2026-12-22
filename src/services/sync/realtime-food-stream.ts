import {
  BehaviorSubject,
  defer,
  EMPTY,
  from,
  interval,
  merge,
  Observable,
  Subject,
  throwError,
} from 'rxjs';
import {
  catchError,
  finalize,
  map,
  share,
  switchMap,
  tap,
} from 'rxjs/operators';

import { MOCK_FOOD_LISTINGS } from '@/constants/mock-food-items';
import { FOOD_CACHE_KEY } from '@/services/storage/offline-food-pipeline';
import { SandboxStorageService } from '@/services/storage/sandbox-storage';
import type { FoodListing } from '@/types/food-listing';

const DEFAULT_MOCK_INTERVAL_MS = 10_000;

export interface RealtimeListingEvent {
  type: 'created' | 'updated' | 'removed';
  item: FoodListing;
  timestamp: number;
}

export type RealtimeConnectionStatus =
  | 'idle'
  | 'connecting'
  | 'connected'
  | 'offline-fallback';

export interface RealtimeStreamOptions {
  intervalMs?: number;
  wsUrl?: string;
}

export interface RealtimeFallbackResult {
  listings: FoodListing[];
  cachedAt: number | null;
  isStale: boolean;
  reason: string;
}

export interface RealtimeStreamState {
  status: RealtimeConnectionStatus;
  lastEvent: RealtimeListingEvent | null;
  fallbackListings: FoodListing[] | null;
  cachedAt: number | null;
  isStale: boolean;
  error: string | null;
}

type StreamControl =
  | { mode: 'live'; intervalMs: number; wsUrl?: string }
  | { mode: 'offline'; reason: string }
  | { mode: 'stopped' };

function createMockLiveListing(expiresInMinutes: number, quantity: number): FoodListing {
  return {
    id: 'food-live-005',
    name: 'Paket nasi kotak sore masjid',
    description: 'Sisa kotak konsumsi acara kajian sore, masih hangat dan layak konsumsi.',
    quantity,
    unit: 'kotak',
    expiresAt: new Date(Date.now() + expiresInMinutes * 60_000).toISOString(),
    location: { latitude: -6.2345, longitude: 106.7988 },
    category: 'Siap santap',
    donorName: 'Masjid Agung Al-Azhar',
    pickupArea: 'Kebayoran Baru, Jakarta Selatan',
    distanceKm: 2.6,
    illustration: '🍛',
    illustrationColor: '#FFF3E0',
  };
}

function buildSimulatedEvent(tick: number): RealtimeListingEvent {
  const timestamp = Date.now();
  const phase = tick % 4;
  const baseFirst = MOCK_FOOD_LISTINGS[0];

  if (phase === 0 && baseFirst) {
    return {
      type: 'updated',
      item: {
        ...baseFirst,
        quantity: Math.max(1, baseFirst.quantity - 2),
      },
      timestamp,
    };
  }

  if (phase === 1) {
    return {
      type: 'created',
      item: createMockLiveListing(120, 7),
      timestamp,
    };
  }

  if (phase === 2) {
    return {
      type: 'updated',
      item: createMockLiveListing(105, 4),
      timestamp,
    };
  }

  return {
    type: 'removed',
    item: createMockLiveListing(0, 0),
    timestamp,
  };
}

function parseWebSocketEvent(rawData: unknown): RealtimeListingEvent | null {
  if (typeof rawData !== 'string') return null;
  try {
    const parsed = JSON.parse(rawData) as Partial<RealtimeListingEvent>;
    if (
      (parsed.type === 'created' ||
        parsed.type === 'updated' ||
        parsed.type === 'removed') &&
      parsed.item &&
      typeof parsed.item.id === 'string'
    ) {
      return {
        type: parsed.type,
        item: parsed.item,
        timestamp: typeof parsed.timestamp === 'number' ? parsed.timestamp : Date.now(),
      };
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * Stream pembaruan real-time daftar makanan surplus berbasis RxJS.
 * Mendukung transport WebSocket (jika tersedia) atau mock interval emitter,
 * dengan Graceful Offline Fallback otomatis ke `SandboxStorageService.readCache()`.
 */
class RealtimeFoodStreamService {
  private readonly control$ = new BehaviorSubject<StreamControl>({
    mode: 'live',
    intervalMs: DEFAULT_MOCK_INTERVAL_MS,
  });

  private readonly state$ = new BehaviorSubject<RealtimeStreamState>({
    status: 'idle',
    lastEvent: null,
    fallbackListings: null,
    cachedAt: null,
    isStale: false,
    error: null,
  });

  private readonly manualEvents$ = new Subject<RealtimeListingEvent>();
  private readonly errorInjection$ = new Subject<Error>();
  private activeSubscribers = 0;
  private lastLiveOptions: RealtimeStreamOptions = {
    intervalMs: DEFAULT_MOCK_INTERVAL_MS,
  };

  public readonly streamState$: Observable<RealtimeStreamState> = this.state$.asObservable();

  public readonly events$: Observable<RealtimeListingEvent> = defer(() => {
    this.activeSubscribers += 1;

    return merge(
      this.manualEvents$,
      this.control$.pipe(
        switchMap((control) => {
          if (control.mode === 'stopped') {
            return EMPTY;
          }

          if (control.mode === 'offline') {
            return from(this.performOfflineFallback(control.reason)).pipe(
              switchMap((fallback) => this.toFallbackEventStream(fallback))
            );
          }

          return merge(
            this.createLiveSource$(control),
            this.errorInjection$.pipe(switchMap((err) => throwError(() => err)))
          ).pipe(
            catchError((err: unknown) => {
              const reason =
                err instanceof Error
                  ? err.message
                  : 'Koneksi stream real-time terputus.';
              return from(this.performOfflineFallback(reason)).pipe(
                switchMap((fallback) => this.toFallbackEventStream(fallback))
              );
            })
          );
        })
      )
    ).pipe(
      tap((event) => {
        const current = this.state$.getValue();
        this.state$.next({
          ...current,
          lastEvent: event,
        });
      }),
      finalize(() => {
        this.activeSubscribers = Math.max(0, this.activeSubscribers - 1);
        if (this.activeSubscribers === 0) {
          const current = this.state$.getValue();
          if (current.status !== 'offline-fallback') {
            this.state$.next({ ...current, status: 'idle' });
          }
        }
      })
    );
  }).pipe(
    share({
      connector: () => new Subject<RealtimeListingEvent>(),
      resetOnError: true,
      resetOnComplete: true,
      resetOnRefCountZero: true,
    })
  );

  /**
   * Memulai atau mengonfigurasi ulang stream real-time (WebSocket atau mock interval emitter).
   */
  public start(options: RealtimeStreamOptions = {}): void {
    const intervalMs = options.intervalMs ?? this.lastLiveOptions.intervalMs ?? DEFAULT_MOCK_INTERVAL_MS;
    const wsUrl = options.wsUrl ?? this.lastLiveOptions.wsUrl;
    this.lastLiveOptions = { intervalMs, wsUrl };
    this.control$.next({ mode: 'live', intervalMs, wsUrl });
  }

  /**
   * Menghentikan stream pembaruan real-time secara bersih.
   */
  public stop(): void {
    this.control$.next({ mode: 'stopped' });
    const current = this.state$.getValue();
    this.state$.next({
      ...current,
      status: 'idle',
    });
  }

  /**
   * Menghubungkan ulang stream real-time setelah kondisi offline fallback.
   */
  public reconnect(): void {
    this.start(this.lastLiveOptions);
  }

  /**
   * Menyuntikkan event real-time secara manual ke subscriber aktif.
   */
  public emitEvent(event: RealtimeListingEvent): void {
    this.manualEvents$.next(event);
  }

  /**
   * Mensimulasikan gangguan koneksi/stream agar jalur Graceful Offline Fallback terpicu.
   */
  public simulateConnectionError(
    reason = 'Koneksi real-time terputus. Beralih ke cache sandbox.'
  ): void {
    if (
      this.activeSubscribers > 0 &&
      this.control$.getValue().mode === 'live' &&
      this.state$.getValue().status !== 'offline-fallback'
    ) {
      this.errorInjection$.next(new Error(reason));
      return;
    }

    this.control$.next({ mode: 'offline', reason });
    if (this.activeSubscribers === 0) {
      void this.performOfflineFallback(reason);
    }
  }

  /**
   * Membaca cache lokal Scoped Storage secara langsung sebagai Graceful Offline Fallback.
   */
  public async performOfflineFallback(
    reason = 'Stream real-time sedang offline.'
  ): Promise<RealtimeFallbackResult> {
    let listings: FoodListing[] = [];
    let cachedAt: number | null = null;
    let isStale = false;

    try {
      const cached = await SandboxStorageService.readCache<FoodListing[]>(
        FOOD_CACHE_KEY
      );
      if (cached) {
        listings = cached.data;
        cachedAt = cached.cachedAt;
        isStale = cached.isStale;
      }
    } catch (storageError) {
      console.warn('Gagal membaca fallback cache sandbox:', storageError);
    }

    const current = this.state$.getValue();
    this.state$.next({
      ...current,
      status: 'offline-fallback',
      fallbackListings: listings,
      cachedAt,
      isStale,
      error: reason,
    });

    return { listings, cachedAt, isStale, reason };
  }

  public getStateSnapshot(): RealtimeStreamState {
    return this.state$.getValue();
  }

  private createLiveSource$(
    control: Extract<StreamControl, { mode: 'live' }>
  ): Observable<RealtimeListingEvent> {
    if (control.wsUrl && typeof WebSocket !== 'undefined') {
      return this.createWebSocketSource$(control.wsUrl);
    }
    return this.createMockIntervalSource$(control.intervalMs);
  }

  private createMockIntervalSource$(intervalMs: number): Observable<RealtimeListingEvent> {
    return defer(() => {
      const current = this.state$.getValue();
      this.state$.next({
        ...current,
        status: 'connected',
        error: null,
      });

      return interval(intervalMs).pipe(map((tick) => buildSimulatedEvent(tick)));
    });
  }

  private createWebSocketSource$(wsUrl: string): Observable<RealtimeListingEvent> {
    return new Observable<RealtimeListingEvent>((subscriber) => {
      const current = this.state$.getValue();
      this.state$.next({
        ...current,
        status: 'connecting',
        error: null,
      });

      const socket = new WebSocket(wsUrl);

      socket.onopen = () => {
        const prev = this.state$.getValue();
        this.state$.next({
          ...prev,
          status: 'connected',
          error: null,
        });
      };

      socket.onmessage = (message) => {
        const event = parseWebSocketEvent(message.data);
        if (event) {
          subscriber.next(event);
        }
      };

      socket.onerror = () => {
        subscriber.error(new Error('Koneksi WebSocket real-time mengalami gangguan.'));
      };

      socket.onclose = (closeEvent) => {
        if (!closeEvent.wasClean) {
          subscriber.error(
            new Error(`Koneksi WebSocket terputus (kode ${closeEvent.code}).`)
          );
          return;
        }
        subscriber.complete();
      };

      return () => {
        socket.onopen = null;
        socket.onmessage = null;
        socket.onerror = null;
        socket.onclose = null;
        if (
          socket.readyState === WebSocket.OPEN ||
          socket.readyState === WebSocket.CONNECTING
        ) {
          socket.close();
        }
      };
    });
  }

  private toFallbackEventStream(
    fallback: RealtimeFallbackResult
  ): Observable<RealtimeListingEvent> {
    if (fallback.listings.length === 0) {
      return EMPTY;
    }

    const timestamp = fallback.cachedAt ?? Date.now();
    return from(
      fallback.listings.map(
        (item): RealtimeListingEvent => ({
          type: 'updated',
          item,
          timestamp,
        })
      )
    );
  }
}

export const realtimeFoodStream = new RealtimeFoodStreamService();
