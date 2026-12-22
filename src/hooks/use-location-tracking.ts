import { useCallback, useEffect, useRef, useState } from 'react';
import * as Location from 'expo-location';
import type { Subscription as RxSubscription } from 'rxjs';

import type {
  PermissionStatus,
  TrackingMode,
  UserLocation,
} from '@/types/location';
import { locationStream } from '@/services/location/location-stream';
import {
  calculateAdaptiveInterval,
  TRACKING_PROFILES,
} from '@/services/location/tracking-config';

export interface UseLocationTrackingResult {
  location: UserLocation | null;
  error: string | null;
  isTracking: boolean;
  permissionStatus: PermissionStatus;
  trackingMode: TrackingMode;
  currentInterval: {
    distanceInterval: number;
    timeInterval: number;
  };
  setTrackingMode: (mode: TrackingMode) => void;
  startTracking: () => Promise<void>;
  stopTracking: () => void;
  refreshLocation: () => Promise<void>;
  requestPermission: () => Promise<boolean>;
}

export function useLocationTracking(
  initialMode: TrackingMode = 'adaptive'
): UseLocationTrackingResult {
  const [location, setLocation] = useState<UserLocation | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isTracking, setIsTracking] = useState<boolean>(false);
  const [permissionStatus, setPermissionStatus] = useState<PermissionStatus>('idle');
  const [trackingMode, setTrackingModeState] = useState<TrackingMode>(initialMode);
  const [currentInterval, setCurrentInterval] = useState<{
    distanceInterval: number;
    timeInterval: number;
  }>(() => {
    const profile = TRACKING_PROFILES[initialMode];
    return {
      distanceInterval: profile.distanceInterval,
      timeInterval: profile.timeInterval,
    };
  });

  const locationWatcherRef = useRef<Location.LocationSubscription | null>(null);
  const rxSubscriptionRef = useRef<RxSubscription | null>(null);
  const isMountedRef = useRef(true);
  const trackingGenerationRef = useRef(0);
  const trackingModeRef = useRef<TrackingMode>(initialMode);
  const currentIntervalRef = useRef(currentInterval);

  useEffect(() => {
    trackingModeRef.current = trackingMode;
    currentIntervalRef.current = currentInterval;
  }, [trackingMode, currentInterval]);

  /**
   * Meminta izin runtime lokasi perangkat.
   */
  const requestPermission = useCallback(async (): Promise<boolean> => {
    try {
      if (isMountedRef.current) {
        setPermissionStatus('requesting');
      }
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (!isMountedRef.current) {
        return status === Location.PermissionStatus.GRANTED;
      }

      if (status === Location.PermissionStatus.GRANTED) {
        setPermissionStatus('granted');
        setError(null);
        return true;
      } else {
        setPermissionStatus('denied');
        setError('Izin akses lokasi ditolak oleh pengguna.');
        return false;
      }
    } catch (err) {
      if (isMountedRef.current) {
        const msg = err instanceof Error ? err.message : 'Gagal meminta izin lokasi.';
        setError(msg);
        setPermissionStatus('denied');
      }
      return false;
    }
  }, []);

  /**
   * Menghentikan langganan tracking lokasi aktif.
   */
  const stopTracking = useCallback(() => {
    trackingGenerationRef.current += 1;
    if (locationWatcherRef.current) {
      locationWatcherRef.current.remove();
      locationWatcherRef.current = null;
    }
    if (isMountedRef.current) {
      setIsTracking(false);
    }
  }, []);

  /**
   * Memulai atau mengonfigurasi ulang watcher dengan interval tertentu.
   */
  const startWatcherWithInterval = useCallback(
    async (
      distInterval: number,
      timeInt: number,
      accuracy: Location.Accuracy,
      generation: number
    ) => {
      if (generation !== trackingGenerationRef.current || !isMountedRef.current) return;

      // Hapus watcher sebelumnya jika ada
      if (locationWatcherRef.current) {
        locationWatcherRef.current.remove();
        locationWatcherRef.current = null;
      }

      try {
        const sub = await Location.watchPositionAsync(
          {
            accuracy,
            timeInterval: timeInt,
            distanceInterval: distInterval,
          },
          (rawLoc) => {
            if (generation !== trackingGenerationRef.current || !isMountedRef.current) {
              return;
            }
            // Alirkan ke RxJS pipeline untuk filtering
            locationStream.emitRawLocation(rawLoc);
          }
        );

        if (generation !== trackingGenerationRef.current || !isMountedRef.current) {
          sub.remove();
          return;
        }

        locationWatcherRef.current = sub;
        setIsTracking(true);
        setCurrentInterval({ distanceInterval: distInterval, timeInterval: timeInt });
      } catch (err) {
        if (generation !== trackingGenerationRef.current || !isMountedRef.current) return;
        const msg = err instanceof Error ? err.message : 'Gagal memulai pemantauan lokasi.';
        setError(msg);
        setIsTracking(false);
      }
    },
    []
  );

  /**
   * Memulai tracking lokasi sesuai mode yang dipilih.
   */
  const startTracking = useCallback(async () => {
    if (!isMountedRef.current) return;
    const generation = trackingGenerationRef.current + 1;
    trackingGenerationRef.current = generation;
    setError(null);
    let hasPerm = permissionStatus === 'granted';

    if (!hasPerm) {
      hasPerm = await requestPermission();
      if (!hasPerm || generation !== trackingGenerationRef.current || !isMountedRef.current) {
        return;
      }
    }

    try {
      // Ambil posisi awal segera agar UI tidak menunggu interval pertama
      const initialPos = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      if (generation !== trackingGenerationRef.current || !isMountedRef.current) return;
      locationStream.emitRawLocation(initialPos);

      // Mulai watcher berdasarkan mode
      const mode = trackingModeRef.current;
      const profile = TRACKING_PROFILES[mode];

      await startWatcherWithInterval(
        profile.distanceInterval,
        profile.timeInterval,
        profile.accuracy,
        generation
      );
    } catch (err) {
      if (generation !== trackingGenerationRef.current || !isMountedRef.current) return;
      const msg = err instanceof Error ? err.message : 'Gagal mendapatkan lokasi awal.';
      setError(msg);
    }
  }, [permissionStatus, requestPermission, startWatcherWithInterval]);

  /**
   * Mengambil posisi saat ini secara manual.
   */
  const refreshLocation = useCallback(async () => {
    if (!isMountedRef.current) return;
    try {
      let hasPerm = permissionStatus === 'granted';
      if (!hasPerm) {
        hasPerm = await requestPermission();
        if (!hasPerm || !isMountedRef.current) return;
      }
      const current = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.High,
      });
      if (!isMountedRef.current) return;
      locationStream.emitRawLocation(current);
    } catch (err) {
      if (!isMountedRef.current) return;
      const msg = err instanceof Error ? err.message : 'Gagal memperbarui lokasi.';
      setError(msg);
    }
  }, [permissionStatus, requestPermission]);

  /**
   * Mengubah mode tracking secara dinamis.
   */
  const setTrackingMode = useCallback(
    (mode: TrackingMode) => {
      if (!isMountedRef.current) return;
      setTrackingModeState(mode);
      trackingModeRef.current = mode;

      if (isTracking) {
        const profile = TRACKING_PROFILES[mode];
        const generation = trackingGenerationRef.current + 1;
        trackingGenerationRef.current = generation;
        void startWatcherWithInterval(
          profile.distanceInterval,
          profile.timeInterval,
          profile.accuracy,
          generation
        );
      }
    },
    [isTracking, startWatcherWithInterval]
  );

  /**
   * Langganan ke RxJS Pipeline untuk menerima lokasi yang sudah difilter & bebas noise.
   */
  useEffect(() => {
    let active = true;
    isMountedRef.current = true;

    rxSubscriptionRef.current = locationStream.location$.subscribe({
      next: (cleanedLoc) => {
        if (!active || !isMountedRef.current) return;
        setLocation(cleanedLoc);

        // Logika Adaptif: Jika dalam mode 'adaptive', periksa kecepatan dan recalibrate interval
        if (trackingModeRef.current === 'adaptive' && locationWatcherRef.current) {
          const adaptive = calculateAdaptiveInterval(cleanedLoc.speed);
          const current = currentIntervalRef.current;

          // Hanya kalibrasi ulang jika ada perubahan threshold interval yang signifikan
          if (
            Math.abs(adaptive.distanceInterval - current.distanceInterval) >= 5 ||
            Math.abs(adaptive.timeInterval - current.timeInterval) >= 1000
          ) {
            const generation = trackingGenerationRef.current + 1;
            trackingGenerationRef.current = generation;
            void startWatcherWithInterval(
              adaptive.distanceInterval,
              adaptive.timeInterval,
              Location.Accuracy.High,
              generation
            );
          }
        }
      },
      error: (err: unknown) => {
        if (!active || !isMountedRef.current) return;
        const msg = err instanceof Error ? err.message : 'Aliran lokasi mengalami gangguan.';
        setError(msg);
        setIsTracking(false);
      },
    });

    return () => {
      active = false;
      isMountedRef.current = false;
      trackingGenerationRef.current += 1;
      locationWatcherRef.current?.remove();
      locationWatcherRef.current = null;
      if (rxSubscriptionRef.current) {
        rxSubscriptionRef.current.unsubscribe();
        rxSubscriptionRef.current = null;
      }
    };
  }, [startWatcherWithInterval]);

  return {
    location,
    error,
    isTracking,
    permissionStatus,
    trackingMode,
    currentInterval,
    setTrackingMode,
    startTracking,
    stopTracking,
    refreshLocation,
    requestPermission,
  };
}
