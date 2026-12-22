import React from 'react';
import {
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  useWindowDimensions,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import Animated, { FadeInDown, FadeOutDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CATEGORY_METADATA } from '@/constants/nyambagi-poi';
import type { NyambagiPOI, SpatialDistanceResult } from '@/types/location';

interface MarkerDetailCardProps {
  poi: NyambagiPOI;
  distanceResult: SpatialDistanceResult | null;
  onCenterOnMarker: () => void;
  onClose: () => void;
  containerStyle?: StyleProp<ViewStyle>;
}

function getCompassDirection(bearing?: number): string {
  if (bearing === undefined) return '';
  const directions = ['U', 'TL', 'T', 'TG', 'S', 'BD', 'B', 'BL'];
  const index = Math.round(bearing / 45) % 8;
  return directions[index];
}

export function MarkerDetailCard({
  poi,
  distanceResult,
  onCenterOnMarker,
  onClose,
  containerStyle,
}: MarkerDetailCardProps) {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const isLandscape = width > height;

  const meta = CATEGORY_METADATA[poi.category];

  const stockBadgeConfig = {
    available: { text: 'Stok Tersedia', bg: '#DCFCE7', color: '#166534' },
    limited: { text: 'Stok Terbatas', bg: '#FEF9C3', color: '#854D0E' },
    depleted: { text: 'Stok Habis', bg: '#FEE2E2', color: '#991B1B' },
  }[poi.stockStatus];

  const distanceAccessibilitySummary = distanceResult
    ? `berjarak ${distanceResult.formatted}`
    : 'sedang menghitung jarak';

  const bottomOffset =
    Platform.OS === 'web'
      ? 88
      : isLandscape
        ? Math.max(12, insets.bottom + 8)
        : Math.max(16, insets.bottom + 12);

  const responsiveCardStyle: ViewStyle = isLandscape
    ? {
        left: Math.max(16, insets.left + 12),
        bottom: bottomOffset,
        width: Math.min(390, Math.round(width * 0.46)),
        maxHeight: Math.max(170, height - Math.max(96, insets.top + 84)),
      }
    : {
        left: Math.max(16, insets.left + 12),
        right: Math.max(16, insets.right + 12),
        bottom: bottomOffset,
        maxHeight: Math.max(240, Math.round(height * 0.48)),
      };

  return (
    <Animated.View
      entering={FadeInDown.duration(260).springify()}
      exiting={FadeOutDown.duration(200)}
      accessibilityLabel={`Kartu detail marker ${poi.name}, ${meta.label}, ${stockBadgeConfig.text}, ${distanceAccessibilitySummary}`}
      style={[styles.cardContainer, responsiveCardStyle, containerStyle]}>
      <View style={styles.headerRow}>
        <View style={styles.categoryBadgeRow}>
          <View style={[styles.categoryPill, { backgroundColor: meta.color }]}>
            <Text style={styles.categoryPillText}>{meta.label}</Text>
          </View>
          <View style={[styles.stockPill, { backgroundColor: stockBadgeConfig.bg }]}>
            <Text style={[styles.stockPillText, { color: stockBadgeConfig.color }]}>
              {stockBadgeConfig.text}
            </Text>
          </View>
        </View>

        <TouchableOpacity
          onPress={onClose}
          style={styles.closeButton}
          accessibilityRole="button"
          accessibilityLabel={`Tutup detail ${poi.name}`}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
          <Text style={styles.closeButtonText}>✕</Text>
        </TouchableOpacity>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        bounces={false}
        contentContainerStyle={styles.scrollBody}>
        <Text style={styles.poiTitle}>{poi.name}</Text>
        <Text style={styles.poiAddress}>📍 {poi.address}</Text>

        {/* Komputasi Spasial Haversine Card */}
        <View style={styles.haversineSection}>
          <View style={styles.haversineBadgeRow}>
            <Text style={styles.haversineBadge}>📐 Komputasi Spasial Haversine</Text>
          </View>

          <View style={styles.distanceValueRow}>
            {distanceResult ? (
              <>
                <Text style={styles.distanceMainText}>{distanceResult.formatted}</Text>
                <Text style={styles.distanceSubText}>
                  jarak lurus dari posisi Anda
                  {distanceResult.bearing !== undefined &&
                    ` • ${distanceResult.bearing.toFixed(0)}° (${getCompassDirection(distanceResult.bearing)})`}
                </Text>
              </>
            ) : (
              <Text style={styles.distanceSubText}>
                Memuat kalkulasi jarak dari GPS perangkat...
              </Text>
            )}
          </View>
        </View>

        <Text style={styles.poiDescription}>{poi.description}</Text>

        {poi.contactPerson && (
          <Text style={styles.contactText}>📞 Kontak: {poi.contactPerson}</Text>
        )}
      </ScrollView>

      <View style={styles.actionButtonsRow}>
        <TouchableOpacity
          style={styles.primaryActionButton}
          onPress={onCenterOnMarker}
          accessibilityRole="button"
          accessibilityLabel={`Pusatkan peta ke lokasi ${poi.name}`}>
          <Text style={styles.primaryActionButtonText}>🎯 Pusatkan Marker</Text>
        </TouchableOpacity>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  cardContainer: {
    position: 'absolute',
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 10,
    elevation: 8,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    zIndex: 12,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  categoryBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
    flex: 1,
  },
  categoryPill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  categoryPillText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700',
  },
  stockPill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  stockPillText: {
    fontSize: 11,
    fontWeight: '600',
  },
  closeButton: {
    padding: 4,
    marginLeft: 8,
  },
  closeButtonText: {
    fontSize: 16,
    color: '#64748B',
    fontWeight: '600',
  },
  scrollBody: {
    paddingBottom: 8,
  },
  poiTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#0F172A',
    marginBottom: 2,
  },
  poiAddress: {
    fontSize: 12,
    color: '#475569',
    marginBottom: 10,
  },
  haversineSection: {
    backgroundColor: '#F8FAFC',
    borderRadius: 10,
    padding: 10,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  haversineBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
  },
  haversineBadge: {
    fontSize: 10,
    fontWeight: '700',
    color: '#2563EB',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  distanceValueRow: {
    flexDirection: 'column',
  },
  distanceMainText: {
    fontSize: 20,
    fontWeight: '800',
    color: '#1E293B',
  },
  distanceSubText: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 1,
  },
  poiDescription: {
    fontSize: 12,
    color: '#334155',
    lineHeight: 17,
    marginBottom: 6,
  },
  contactText: {
    fontSize: 11,
    color: '#64748B',
    fontStyle: 'italic',
    marginBottom: 4,
  },
  actionButtonsRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 6,
  },
  primaryActionButton: {
    flex: 1,
    backgroundColor: '#2563EB',
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryActionButtonText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
});
