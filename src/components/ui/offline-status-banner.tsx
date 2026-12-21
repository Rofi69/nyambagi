import { memo, useCallback } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, {
  FadeInDown,
  FadeOutUp,
} from 'react-native-reanimated';

import { AnimatedPressable } from '@/components/ui/animated-pressable';

export type OfflineSource = 'empty' | 'sandbox-cache' | 'live';

interface OfflineStatusBannerProps {
  source: OfflineSource;
  cachedAt: number | null;
  isStale: boolean;
  syncError?: string | null;
  onRetry?: () => void;
}

interface RetryButtonProps {
  backgroundColor: string;
  onPress: () => void;
}

const RetryButton = memo(function RetryButton({
  backgroundColor,
  onPress,
}: RetryButtonProps) {
  return (
    <AnimatedPressable
      onPress={onPress}
      hitSlop={8}
      accessibilityRole="button"
      accessibilityLabel="Coba lagi sinkronisasi data"
      style={[styles.retryButton, { backgroundColor }]}>
      <Text style={styles.retryButtonText}>Coba lagi</Text>
    </AnimatedPressable>
  );
});

function formatCacheAge(cachedAt: number): string {
  const diffMs = Math.max(0, Date.now() - cachedAt);
  const diffMin = Math.floor(diffMs / 60_000);
  if (diffMin < 1) return 'baru saja';
  if (diffMin < 60) return `${diffMin} mnt lalu`;
  const diffHr = Math.floor(diffMin / 60);
  return `${diffHr} jam lalu`;
}

/**
 * Banner indikator status sumber data (live / cache / kosong / gagal sync).
 * Di-render hanya saat offline (source bukan 'live') atau terjadi error sinkronisasi —
 * dikontrol lewat Reanimated entering/exiting agar transisi mulus tanpa setState cascade.
 *
 * Peran Anggota 2: Komponen UI Deklaratif & Micro-interactions.
 */
export const OfflineStatusBanner = memo(function OfflineStatusBanner({
  source,
  cachedAt,
  isStale,
  syncError,
  onRetry,
}: OfflineStatusBannerProps) {
  const handleRetry = useCallback(() => {
    onRetry?.();
  }, [onRetry]);

  const normalizedError = syncError?.trim() || null;
  const hasSyncError = normalizedError !== null;
  const isOffline = source !== 'live';

  if (!isOffline && !hasSyncError) return null;

  const isCache = source === 'sandbox-cache';
  const cacheAgeLabel = cachedAt !== null ? formatCacheAge(cachedAt) : '—';

  const bgColor = hasSyncError ? '#FDECEA' : isStale ? '#FFF3CD' : '#E8F5E9';
  const borderColor = hasSyncError ? '#F5C2C0' : isStale ? '#FFDBA4' : '#A5D6A7';
  const textColor = hasSyncError ? '#8B1E1E' : isStale ? '#7C5800' : '#1B5E20';
  const retryBgColor = hasSyncError ? '#8B1E1E' : isStale ? '#7C5800' : '#176B4A';
  const icon = hasSyncError ? '⚠️' : isCache ? '📦' : '🔌';
  const title = hasSyncError
    ? 'Gagal sinkronisasi'
    : isCache
      ? isStale
        ? 'Data cache kedaluwarsa'
        : 'Mode Offline'
      : 'Tanpa Koneksi';
  const label = hasSyncError
    ? isCache
      ? `${normalizedError} · Cache ${cacheAgeLabel}`
      : normalizedError
    : isCache
      ? isStale
        ? `Cache kedaluwarsa · ${cacheAgeLabel}`
        : `Cache offline · ${cacheAgeLabel}`
      : 'Belum ada data — sambungkan internet';

  return (
    <Animated.View
      entering={FadeInDown.duration(260).springify()}
      exiting={FadeOutUp.duration(200)}
      style={[styles.banner, { backgroundColor: bgColor, borderColor }]}
      accessibilityRole="alert"
      accessibilityLabel={`${title}. ${label}`}>
      <Text style={styles.icon}>{icon}</Text>
      <View style={styles.copyBlock}>
        <Text style={[styles.title, { color: textColor }]}>{title}</Text>
        <Text style={[styles.subtitle, { color: textColor }]}>{label}</Text>
      </View>
      {onRetry && <RetryButton backgroundColor={retryBgColor} onPress={handleRetry} />}
    </Animated.View>
  );
});

const styles = StyleSheet.create({
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 10,
  },
  icon: {
    fontSize: 20,
  },
  copyBlock: {
    flex: 1,
  },
  title: {
    fontSize: 12,
    fontWeight: '700',
  },
  subtitle: {
    fontSize: 10,
    marginTop: 2,
    lineHeight: 14,
  },
  retryButton: {
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  retryButtonText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700',
  },
});
