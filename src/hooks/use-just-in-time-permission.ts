import { useCallback, useEffect, useState } from 'react';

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

  useEffect(() => {
    let active = true;
    void checkJITPermission(domain).then((res) => {
      if (active) setInfo(res);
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
    setIsLoading(true);
    try {
      const current = await checkJITPermission(domain);
      setInfo(current);

      if (current.status === 'granted') {
        return true;
      }

      setShowRationale(true);
      return false;
    } finally {
      setIsLoading(false);
    }
  }, [domain]);

  /**
   * Dipanggil saat pengguna menekan "Lanjutkan" pada modal rationale JIT.
   */
  const confirmRationaleAndRequest = useCallback(async (): Promise<boolean> => {
    setIsLoading(true);
    setShowRationale(false);
    try {
      const updated = await requestJITPermission(domain);
      setInfo(updated);
      return updated.status === 'granted';
    } finally {
      setIsLoading(false);
    }
  }, [domain]);

  const dismissRationale = useCallback(() => {
    setShowRationale(false);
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
