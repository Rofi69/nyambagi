import { Observable, Subject } from 'rxjs';
import { share } from 'rxjs/operators';

import type { FoodListing } from '@/types/food-listing';

export type RealtimeFoodEvent =
  | { type: 'UPSERT_LISTING'; payload: FoodListing; timestamp: number }
  | { type: 'REMOVE_LISTING'; payload: { id: string }; timestamp: number }
  | {
      type: 'SYNC_STATUS';
      payload: { isOnline: boolean; error?: string | null };
      timestamp: number;
    };

/**
 * Stream RxJS untuk event pembaruan makanan dan status sinkronisasi realtime.
 * Mengikuti pola `location-stream.ts` agar subscriber dapat melakukan unsubscribe bersih.
 */
class RealtimeFoodStreamService {
  private readonly eventSubject$ = new Subject<RealtimeFoodEvent>();

  public readonly events$: Observable<RealtimeFoodEvent> = this.eventSubject$.pipe(
    share()
  );

  public emitEvent(event: RealtimeFoodEvent): void {
    this.eventSubject$.next(event);
  }

  public emitListingUpsert(listing: FoodListing): void {
    this.eventSubject$.next({
      type: 'UPSERT_LISTING',
      payload: listing,
      timestamp: Date.now(),
    });
  }

  public emitListingRemove(id: string): void {
    this.eventSubject$.next({
      type: 'REMOVE_LISTING',
      payload: { id },
      timestamp: Date.now(),
    });
  }

  public emitSyncStatus(isOnline: boolean, error?: string | null): void {
    this.eventSubject$.next({
      type: 'SYNC_STATUS',
      payload: { isOnline, error: error ?? null },
      timestamp: Date.now(),
    });
  }
}

export const realtimeFoodStream = new RealtimeFoodStreamService();
