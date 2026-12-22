import { useCallback, useEffect, useRef, useState } from 'react';

import {
  checkJITPermission,
  openAppPermissionSettings,
  requestJITPermission,
  type JITPermissionInfo,
  type PermissionDomain,
} from '@/services/permissions/jit-permissions';

export interface UseJustInTimePermissionResult {
  info: JITPermissionInfo | null;
  isGranted: boolean;
  isBlocked: boolean;
  isLoading: boolean;
  showRationale: boolean;
  ensurePermission: () => Promise<boolean>;
  confirmRationaleAndRequest: () => Promise<boolean>;
  dismissRationale: () => void;
  openSettings: () => Promise<void>;
}

/**
 * Hook alur Just-In-Time (JIT) Runtime Permission.
 * Peran Anggota 3: Manajemen Izin Runtime & Scoped Storage.
 */
export function useJustInTimePermission(
  domain: PermissionDomain
): UseJustInTimePermissionResult {
  const [info, setInfo] = useState<JITPermissionInfo | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [showRationale, setShowRationale] = useState(false);
  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    void checkJITPermission(domain)
      .then((res) => {
        if (active && isMountedRef.current) setInfo(res);
      })
      .catch((err: unknown) => {
        if (active && isMountedRef.current) {
          console.error('Gagal memeriksa status izin just-in-time.', err);
        }
      });
    return () => {
      active = false;
    };
  }, [domain]);

  /**
   * Dipanggil tepat sebelum fitur diakses.
   * Jika belum granted, tampilkan rationale terlebih dahulu sebelum dialog OS.
   */
  const ensurePermission = useCallback(async (): Promise<boolean> => {
    if (!isMountedRef.current) return false;
    setIsLoading(true);
    try {
      const current = await checkJITPermission(domain);
      if (!isMountedRef.current) {
        return current.status === 'granted';
      }
      setInfo(current);

      if (current.status === 'granted') {
        return true;
      }

      setShowRationale(true);
      return false;
    } finally {
      if (isMountedRef.current) {
        setIsLoading(false);
      }
    }
  }, [domain]);

  /**
   * Dipanggil saat pengguna menekan "Lanjutkan" pada modal rationale JIT.
   */
  const confirmRationaleAndRequest = useCallback(async (): Promise<boolean> => {
    if (!isMountedRef.current) return false;
    setIsLoading(true);
    setShowRationale(false);
    try {
      const updated = await requestJITPermission(domain);
      if (!isMountedRef.current) {
        return updated.status === 'granted';
      }
      setInfo(updated);
      return updated.status === 'granted';
    } finally {
      if (isMountedRef.current) {
        setIsLoading(false);
      }
    }
  }, [domain]);

  const dismissRationale = useCallback(() => {
    if (isMountedRef.current) {
      setShowRationale(false);
    }
  }, []);

  const openSettings = useCallback(async () => {
    await openAppPermissionSettings();
  }, []);

  return {
    info,
    isGranted: info?.status === 'granted',
    isBlocked: info?.status === 'blocked',
    isLoading,
    showRationale,
    ensurePermission,
    confirmRationaleAndRequest,
    dismissRationale,
    openSettings,
  };
}
