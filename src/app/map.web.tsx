import { Link } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { MarkerDetailCard } from '@/components/map/marker-detail-card';
import {
  CATEGORY_METADATA,
  filterPoisByCategory,
  NYAMBAGI_POIS,
  POI_CATEGORY_OPTIONS,
  type POICategoryFilter,
} from '@/constants/nyambagi-poi';
import type { NyambagiPOI } from '@/types/location';
import { calculateSpatialDistance } from '@/utils/spatial/haversine';

const DEMO_COORDINATES = {
  latitude: -6.195,
  longitude: 106.827,
};

function clampZoom(zoom: number): number {
  return Math.min(2.2, Math.max(0.7, zoom));
}

export default function MapWebScreen() {
  const { width, height } = useWindowDimensions();
  const isLandscape = width > height;
  const isWide = width >= 768 || isLandscape;

  const [selectedCategory, setSelectedCategory] = useState<POICategoryFilter>('all');
  const [selectedPoi, setSelectedPoi] = useState<NyambagiPOI | null>(null);
  const [focusCoord, setFocusCoord] = useState(DEMO_COORDINATES);
  const [zoomFactor, setZoomFactor] = useState(1);

  const mapCanvasHeight = isLandscape
    ? Math.max(250, Math.round(height * 0.56))
    : Math.max(260, Math.round(height * 0.36));

  const nearbyPoints = useMemo(() => {
    const filtered = filterPoisByCategory(NYAMBAGI_POIS, selectedCategory);

    return filtered
      .map((poi) => ({
        poi,
        distance: calculateSpatialDistance(focusCoord, poi.coordinates),
      }))
      .sort((first, second) => first.distance.meters - second.distance.meters);
  }, [focusCoord, selectedCategory]);

  const selectedDistanceResult = useMemo(() => {
    if (!selectedPoi) return null;
    return calculateSpatialDistance(focusCoord, selectedPoi.coordinates);
  }, [focusCoord, selectedPoi]);

  const handleSelectCategory = useCallback(
    (category: POICategoryFilter) => {
      setSelectedCategory(category);
      if (selectedPoi && category !== 'all' && selectedPoi.category !== category) {
        setSelectedPoi(null);
      }
    },
    [selectedPoi]
  );

  const handleCenterOnUser = useCallback(() => {
    setFocusCoord(DEMO_COORDINATES);
    setZoomFactor(1);
  }, []);

  const handleCenterOnMarker = useCallback((poi: NyambagiPOI) => {
    setFocusCoord(poi.coordinates);
    setZoomFactor(1.4);
  }, []);

  // Proyeksi koordinat relatif untuk pratinjau peta interaktif Web
  const projectedPins = useMemo(() => {
    const latSpan = 0.085 / zoomFactor;
    const lngSpan = 0.085 / zoomFactor;

    return nearbyPoints.map(({ poi }) => {
      const rawX = 50 + ((poi.coordinates.longitude - focusCoord.longitude) / lngSpan) * 42;
      const rawY = 50 - ((poi.coordinates.latitude - focusCoord.latitude) / latSpan) * 42;
      return {
        poi,
        leftPercent: Math.min(90, Math.max(10, rawX)),
        topPercent: Math.min(86, Math.max(18, rawY)),
      };
    });
  }, [focusCoord.latitude, focusCoord.longitude, nearbyPoints, zoomFactor]);

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView
        contentContainerStyle={[
          styles.content,
          { maxWidth: isWide ? 1120 : 720, paddingHorizontal: isLandscape ? 20 : 24 },
        ]}>
        <View style={styles.headerBlock}>
          <Text style={styles.eyebrow}>NYAMBAGI · PETA ({isLandscape ? 'LANDSCAPE' : 'PORTRAIT'})</Text>
          <Text style={styles.title}>Titik distribusi terdekat</Text>
          <Text style={styles.description}>
            Pratinjau spasial web responsif berbasis koordinat demo Jakarta. Pelacakan GPS
            real-time dan Google/Apple Maps native tersedia di perangkat Android atau iOS.
          </Text>
        </View>

        <View style={[styles.workspaceLayout, isWide && styles.workspaceLayoutWide]}>
          {/* Kanvas Peta Spasial Web dengan tinggi & posisi overlay adaptif */}
          <View
            style={[
              styles.mapPreviewCard,
              isWide && styles.mapPreviewCardWide,
              { height: mapCanvasHeight },
            ]}
            accessibilityLabel="Pratinjau peta sebaran titik distribusi NyamBagi">
            <View style={styles.gridBackground}>
              <View style={styles.gridLineHorizontal} />
              <View style={styles.gridLineVertical} />
            </View>

            {/* Titik pusat pengguna */}
            <View
              style={styles.centerUserPin}
              accessibilityLabel="Titik pusat koordinat demo pengguna">
              <View style={styles.centerUserDot} />
            </View>

            {/* Pin POI interaktif */}
            {projectedPins.map(({ poi, leftPercent, topPercent }) => {
              const meta = CATEGORY_METADATA[poi.category];
              const isSelected = selectedPoi?.id === poi.id;
              return (
                <TouchableOpacity
                  key={poi.id}
                  onPress={() => setSelectedPoi(poi)}
                  accessibilityRole="button"
                  accessibilityLabel={`Pilih titik ${poi.name}, kategori ${meta.label}`}
                  style={[
                    styles.webPin,
                    {
                      left: `${leftPercent}%`,
                      top: `${topPercent}%`,
                      backgroundColor: meta.color,
                    },
                    isSelected && styles.webPinSelected,
                  ]}>
                  <Text style={styles.webPinText}>{meta.label.slice(0, 2).toUpperCase()}</Text>
                </TouchableOpacity>
              );
            })}

            {/* Overlay filter kategori (menyesuaikan posisi di portrait ↔ landscape) */}
            <View
              style={[
                styles.overlayFilterContainer,
                isLandscape ? styles.overlayFilterLandscape : styles.overlayFilterPortrait,
              ]}>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.filterChipsScroll}>
                {POI_CATEGORY_OPTIONS.map((option) => {
                  const isActive = selectedCategory === option.key;
                  return (
                    <TouchableOpacity
                      key={option.key}
                      style={[styles.filterChip, isActive && styles.filterChipActive]}
                      onPress={() => handleSelectCategory(option.key)}
                      accessibilityRole="button"
                      accessibilityState={{ selected: isActive }}
                      accessibilityLabel={`Filter titik distribusi kategori ${option.label}`}>
                      <Text
                        style={[
                          styles.filterChipText,
                          isActive && styles.filterChipTextActive,
                        ]}>
                        {option.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            </View>

            {/* Kontrol Zoom & Lokasi */}
            <View
              style={[
                styles.overlayControlsContainer,
                isLandscape ? styles.overlayControlsLandscape : styles.overlayControlsPortrait,
              ]}>
              <TouchableOpacity
                style={styles.controlButton}
                onPress={() => setZoomFactor((prev) => clampZoom(prev + 0.25))}
                accessibilityRole="button"
                accessibilityLabel="Perbesar tampilan peta">
                <Text style={styles.controlButtonText}>+</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.controlButton}
                onPress={() => setZoomFactor((prev) => clampZoom(prev - 0.25))}
                accessibilityRole="button"
                accessibilityLabel="Perkecil tampilan peta">
                <Text style={styles.controlButtonText}>−</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.controlButton}
                onPress={handleCenterOnUser}
                accessibilityRole="button"
                accessibilityLabel="Pusatkan peta ke lokasi demo awal">
                <Text style={styles.controlIconText}>🎯</Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* Daftar Titik Distribusi */}
          <View style={[styles.listColumn, isWide && styles.listColumnWide]}>
            {nearbyPoints.map(({ poi, distance }) => {
              const isSelected = selectedPoi?.id === poi.id;
              return (
                <TouchableOpacity
                  key={poi.id}
                  onPress={() => setSelectedPoi(poi)}
                  accessibilityRole="button"
                  accessibilityState={{ selected: isSelected }}
                  accessibilityLabel={`${poi.name}, berjarak ${distance.formatted}, ${poi.address}`}
                  style={[styles.card, isSelected && styles.cardSelected]}>
                  <View style={styles.cardHeading}>
                    <Text style={styles.name}>{poi.name}</Text>
                    <Text style={styles.distance}>{distance.formatted}</Text>
                  </View>
                  <Text style={styles.address}>{poi.address}</Text>
                  <Text style={styles.detail}>{poi.description}</Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        <Link href="/" asChild>
          <Pressable
            accessibilityRole="link"
            accessibilityLabel="Kembali ke halaman beranda inventaris"
            style={styles.backButton}>
            <Text style={styles.backText}>Kembali ke inventaris</Text>
          </Pressable>
        </Link>
      </ScrollView>

      {selectedPoi && (
        <MarkerDetailCard
          key={selectedPoi.id}
          poi={selectedPoi}
          distanceResult={selectedDistanceResult}
          onCenterOnMarker={() => handleCenterOnMarker(selectedPoi)}
          onClose={() => setSelectedPoi(null)}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  content: {
    width: '100%',
    alignSelf: 'center',
    paddingVertical: 24,
    paddingBottom: 96,
    gap: 16,
  },
  headerBlock: {
    gap: 6,
  },
  eyebrow: {
    color: '#0F766E',
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 1,
  },
  title: {
    color: '#0F172A',
    fontSize: 28,
    fontWeight: '700',
  },
  description: {
    color: '#475569',
    fontSize: 15,
    lineHeight: 22,
  },
  workspaceLayout: {
    flexDirection: 'column',
    gap: 16,
  },
  workspaceLayoutWide: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 20,
  },
  mapPreviewCard: {
    position: 'relative',
    width: '100%',
    borderRadius: 18,
    backgroundColor: '#E2EFEA',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    overflow: 'hidden',
  },
  mapPreviewCardWide: {
    flex: 1.05,
  },
  gridBackground: {
    ...StyleSheet.absoluteFill,
    justifyContent: 'center',
    alignItems: 'center',
  },
  gridLineHorizontal: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: 1,
    backgroundColor: 'rgba(15, 118, 110, 0.16)',
  },
  gridLineVertical: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    width: 1,
    backgroundColor: 'rgba(15, 118, 110, 0.16)',
  },
  centerUserPin: {
    position: 'absolute',
    left: '50%',
    top: '50%',
    marginLeft: -10,
    marginTop: -10,
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: 'rgba(37, 99, 235, 0.25)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  centerUserDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#2563EB',
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  webPin: {
    position: 'absolute',
    marginLeft: -15,
    marginTop: -15,
    width: 30,
    height: 30,
    borderRadius: 15,
    borderWidth: 2,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 3,
  },
  webPinSelected: {
    borderColor: '#FDE047',
    borderWidth: 3,
    transform: [{ scale: 1.15 }],
  },
  webPinText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '800',
  },
  overlayFilterContainer: {
    position: 'absolute',
    left: 12,
  },
  overlayFilterPortrait: {
    top: 12,
    right: 12,
  },
  overlayFilterLandscape: {
    top: 12,
    right: 148,
  },
  filterChipsScroll: {
    gap: 6,
  },
  filterChip: {
    backgroundColor: 'rgba(255, 255, 255, 0.94)',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderWidth: 1,
    borderColor: '#CBD5E1',
  },
  filterChipActive: {
    backgroundColor: '#176B4A',
    borderColor: '#176B4A',
  },
  filterChipText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#334155',
  },
  filterChipTextActive: {
    color: '#FFFFFF',
  },
  overlayControlsContainer: {
    position: 'absolute',
    gap: 8,
  },
  overlayControlsPortrait: {
    right: 12,
    bottom: 12,
    flexDirection: 'row',
  },
  overlayControlsLandscape: {
    right: 12,
    top: 12,
    flexDirection: 'row',
  },
  controlButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    alignItems: 'center',
    justifyContent: 'center',
  },
  controlButtonText: {
    fontSize: 18,
    fontWeight: '700',
    color: '#0F172A',
  },
  controlIconText: {
    fontSize: 15,
  },
  listColumn: {
    width: '100%',
    gap: 12,
  },
  listColumnWide: {
    flex: 0.95,
  },
  card: {
    padding: 16,
    gap: 8,
    borderRadius: 16,
    backgroundColor: '#FFFFFF',
    borderColor: '#E2E8F0',
    borderWidth: 1,
  },
  cardSelected: {
    borderColor: '#176B4A',
    borderWidth: 2,
    backgroundColor: '#F0FDF4',
  },
  cardHeading: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
  },
  name: {
    flex: 1,
    color: '#0F172A',
    fontSize: 16,
    fontWeight: '700',
  },
  distance: {
    color: '#0F766E',
    fontSize: 14,
    fontWeight: '700',
  },
  address: {
    color: '#475569',
    fontSize: 13,
  },
  detail: {
    color: '#64748B',
    fontSize: 13,
    lineHeight: 19,
  },
  backButton: {
    alignSelf: 'flex-start',
    paddingVertical: 12,
  },
  backText: {
    color: '#0F766E',
    fontSize: 15,
    fontWeight: '700',
  },
});
