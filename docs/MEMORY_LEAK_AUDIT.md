# Audit Zero Memory Leak & Hardware Cleanup — Milestone 5

Tanggal audit: 22 Desember 2026  
Peran: Anggota 3 — Lead Hardware & Spatial/Network Engineer  
Branch: `main`

## Tabel Audit Cleanup Listener, Stream & Siklus Hidup

| File | Sumber Listener / Stream | Mekanisme Cleanup & Error Handling | Status |
|---|---|---|---|
| [`src/hooks/use-location-tracking.ts`](../src/hooks/use-location-tracking.ts) | `Location.watchPositionAsync` (`LocationSubscription`), `Location.getCurrentPositionAsync`, `Location.requestForegroundPermissionsAsync`, `locationStream.location$` (`RxSubscription`) | `useEffect` menandai `active = false` & `isMountedRef.current = false`, menaikkan `trackingGenerationRef`, memanggil `locationWatcherRef.current?.remove()`, dan memanggil `rxSubscriptionRef.current?.unsubscribe()`. Watcher yang selesai terdaftar setelah unmount/pembatalan langsung memanggil `sub.remove()`. Seluruh pembaruan state/emisi pasca-`await` dijaga oleh `isMountedRef` + generation guard, dan `.subscribe({ next, error })` menangani error stream ke `setError`/`setIsTracking(false)`. | **PASS** |
| [`src/hooks/use-just-in-time-permission.ts`](../src/hooks/use-just-in-time-permission.ts) | Async `checkJITPermission(domain)` pada `useEffect` serta callback `ensurePermission`, `confirmRationaleAndRequest`, `dismissRationale` | `useEffect` pemeriksaan awal memakai flag `active = false` saat cleanup dan `.catch(...)` untuk mencegah unhandled rejection. Lifecycle `useEffect` terpisah memelihara `isMountedRef` (`true` saat mount, `false` saat unmount) sehingga `setInfo`, `setShowRationale`, dan `setIsLoading` tidak pernah dipanggil setelah komponen unmount. | **PASS** |
| [`src/hooks/use-offline-food-listings.ts`](../src/hooks/use-offline-food-listings.ts) | `offlineFoodPipeline.foodState$` (`foodStateSub`), `offlineFoodPipeline.filteredListings$` (`filteredSub`), `realtimeFoodStream.events$` (`realtimeSub`), async `hydrateFromSandbox()` & `refresh()` | Cleanup `useEffect` menandai `active = false` & `isMountedRef.current = false`, lalu memanggil `.unsubscribe()` pada `foodStateSub`, `filteredSub`, dan `realtimeSub`. Ketiga `.subscribe({ next, error })` memiliki handler error eksplisit ke `useNetworkStore`. Pembaruan store/state pada `hydrateFromSandbox()` dan `refresh()` dijaga oleh `active && isMountedRef.current`, serta fallback `hydrateFromSandbox()` di `refresh()` dibungkus `try/catch`. | **PASS** |
| [`src/services/location/location-stream.ts`](../src/services/location/location-stream.ts) | `rawLocation$` (`Subject<Location.LocationObject>`) menuju `location$` | Operator `share()` melepaskan langganan hulu secara otomatis ketika seluruh subscriber melakukan `unsubscribe()`. | **PASS** |
| [`src/services/storage/offline-food-pipeline.ts`](../src/services/storage/offline-food-pipeline.ts) | `searchQuery$` & `selectedCategory$` menuju `filteredListings$` (`debounceTime(300)`, `switchMap`) | Operator `shareReplay({ bufferSize: 1, refCount: true })` menurunkan langganan hulu saat jumlah subscriber menjadi nol; `switchMap` membatalkan proyeksi lama secara otomatis saat kriteria pencarian berubah. | **PASS** |
| [`src/services/realtime/realtime-food-stream.ts`](../src/services/realtime/realtime-food-stream.ts) | `eventSubject$` (`Subject<RealtimeFoodEvent>`) menuju `events$` | Operator `share()` melepaskan langganan bersama saat semua hook melakukan `unsubscribe()`. | **PASS** |
| [`src/services/sync/realtime-food-stream.ts`](../src/services/sync/realtime-food-stream.ts) | `WebSocket` (`createWebSocketSource$`) & interval emitter (`createLiveSource$`) pada `events$` | Teardown `Observable` mengosongkan handler (`onopen`, `onmessage`, `onerror`, `onclose` -> `null`) lalu memanggil `socket.close()` bila `CONNECTING`/`OPEN`; `finalize()` mereset `activeSubscribers` & status idle, serta `share({ resetOnError: true, resetOnComplete: true, resetOnRefCountZero: true })` menutup transport saat ref-count nol. | **PASS** |
| [`src/app/map.native.tsx`](../src/app/map.native.tsx) | `useFocusEffect` (`startTracking` / `stopTracking`) & timer pesan status (`statusTimerRef`) | Fokus layar memanggil `startTracking()` dan mengembalikan `stopTracking` sebagai cleanup fokus. Timer pesan `statusTimerRef` dibatalkan sebelum penjadwalan ulang dan dibersihkan via `clearTimeout` pada `useEffect` unmount dengan guard `isMountedRef`. | **PASS** |
| [`src/app/map.tsx`](../src/app/map.tsx) | Timer pesan status (`statusTimerRef`) & pembaruan async `SpatialStorageService.saveLocationLog` | Timer sebelumnya dan timer aktif dibersihkan via `clearTimeout` pada `useEffect` unmount; pembaruan `saveStatusMessage` dibungkus `try/catch` dan dijaga `isMountedRef`. | **PASS** |

## Verifikasi Teknis

Hasil eksekusi perintah verifikasi pada branch `main`:

- `npx tsc --noEmit` — **PASS** (0 error TypeScript).
- `npx eslint src --no-cache` — **PASS** (0 error ESLint / React Compiler tanpa cache).
- `npx expo lint` — **PASS** (0 error lint proyek Expo).
- `node scripts/verify-spatial.cjs` — **PASS** (8/8 pengujian komputasi spasial Haversine, format jarak, bearing kompas, dan geofence lulus 100%).
