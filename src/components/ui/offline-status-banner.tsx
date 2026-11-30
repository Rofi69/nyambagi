import { memo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, {
  FadeInDown,
  FadeOutUp,
} from 'react-native-reanimated';

export type OfflineSource = 'empty' | 'sandbox-cache' | 'live';

interface OfflineStatusBannerProps {
  source: OfflineSource;
  cachedAt: number | null;
  isStale: boolean;
}

function formatCacheAge(cachedAt: number): string {
  const diffMs = Date.now() - cachedAt;
  const diffMin = Math.floor(diffMs / 60_000);
  if (diffMin < 1) return 'baru saja';
  if (diffMin < 60) return `${diffMin} mnt lalu`;
  const diffHr = Math.floor(diffMin / 60);
  return `${diffHr} jam lalu`;
}

/**
 * Banner indikator status sumber data (live / cache / kosong).
 * Di-render hanya saat source bukan 'live' — dikontrol lewat Reanimated entering/exiting
 * agar transisi mulus tanpa setState cascade.
 *
 * Peran Anggota 2: Komponen UI Deklaratif & Micro-interactions.
 */
export const OfflineStatusBanner = memo(function OfflineStatusBanner({
  source,
  cachedAt,
  isStale,
}: OfflineStatusBannerProps) {
  if (source === 'live') return null;

  const isCache = source === 'sandbox-cache';
  const bgColor = isStale ? '#FFF3CD' : '#E8F5E9';
  const borderColor = isStale ? '#FFDBA4' : '#A5D6A7';
  const textColor = isStale ? '#7C5800' : '#1B5E20';
  const icon = isCache ? '📦' : '🔌';
  const label = isCache
    ? isStale
      ? `Cache kedaluwarsa · ${cachedAt ? formatCacheAge(cachedAt) : '—'}`
      : `Cache offline · ${cachedAt ? formatCacheAge(cachedAt) : '—'}`
    : 'Belum ada data — sambungkan internet';

  return (
    <Animated.View
      entering={FadeInDown.duration(260).springify()}
      exiting={FadeOutUp.duration(200)}
      style={[styles.banner, { backgroundColor: bgColor, borderColor }]}
      accessibilityRole="alert"
      accessibilityLabel={label}>
      <Text style={styles.icon}>{icon}</Text>
      <View style={styles.copyBlock}>
        <Text style={[styles.title, { color: textColor }]}>
          {isCache ? (isStale ? 'Data cache kedaluwarsa' : 'Mode Offline') : 'Tanpa Koneksi'}
        </Text>
        <Text style={[styles.subtitle, { color: textColor }]}>{label}</Text>
      </View>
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
});
