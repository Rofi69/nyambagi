import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import {
  Alert,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import MapView, {
  Circle,
  Polyline,
  PROVIDER_GOOGLE,
  type Region,
} from 'react-native-maps';

import {
  filterPoisByCategory,
  NYAMBAGI_POIS,
  POI_CATEGORY_OPTIONS,
  type POICategoryFilter,
} from '@/constants/nyambagi-poi';
import { CustomMapMarker, UserMapMarker } from '@/components/map/custom-map-marker';
import { MarkerDetailCard } from '@/components/map/marker-detail-card';
import { useLocationTracking } from '@/hooks/use-location-tracking';
import { calculateSpatialDistance } from '@/utils/spatial/haversine';
import { getActiveGeofences } from '@/utils/spatial/geofencing';
import { SpatialStorageService } from '@/services/storage/spatial-storage';
import type { NyambagiPOI, TrackingMode } from '@/types/location';

// Koordinat awal default (Pusat Jakarta)
const DEFAULT_COORDINATE: Region = {
  latitude: -6.195,
  longitude: 106.827,
  latitudeDelta: 0.09,
  longitudeDelta: 0.09,
};

const MIN_DELTA = 0.002;
const MAX_DELTA = 40;

function clampDelta(value: number): number {
  return Math.min(MAX_DELTA, Math.max(MIN_DELTA, value));
}

export default function MapScreen() {
  const mapRef = useRef<MapView | null>(null);
  const currentRegionRef = useRef<Region>(DEFAULT_COORDINATE);
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const isLandscape = width > height;

  const {
    location,
    error,
    isTracking,
    trackingMode,
    currentInterval,
    setTrackingMode,
    startTracking,
    stopTracking,
    refreshLocation,
    requestPermission,
  } = useLocationTracking('adaptive');

  const [selectedPoi, setSelectedPoi] = useState<NyambagiPOI | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<POICategoryFilter>('all');
  const [showPolyline, setShowPolyline] = useState<boolean>(true);
  const [showGeofenceCircle, setShowGeofenceCircle] = useState<boolean>(true);
  const [showModeSelector, setShowModeSelector] = useState<boolean>(false);
  const [saveStatusMessage, setSaveStatusMessage] = useState<string | null>(null);
  const statusTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isMountedRef = useRef(true);

  useFocusEffect(
    useCallback(() => {
      void startTracking();
      return stopTracking;
    }, [startTracking, stopTracking])
  );

  useEffect(() => {
    isMountedRef.current = true;
    void SpatialStorageService.cachePOIsLocally(NYAMBAGI_POIS).catch((err: unknown) => {
      console.error('Gagal menyimpan cache titik distribusi.', err);
    });
    return () => {
      isMountedRef.current = false;
      if (statusTimerRef.current) {
        clearTimeout(statusTimerRef.current);
        statusTimerRef.current = null;
      }
    };
  }, []);

  const filteredPois = useMemo(
    () => filterPoisByCategory(NYAMBAGI_POIS, selectedCategory),
    [selectedCategory]
  );

  // Kalkulasi jarak Haversine ke marker yang dipilih secara real-time
  const selectedDistanceResult = useMemo(() => {
    if (!selectedPoi || !location) return null;
    return calculateSpatialDistance(
      { latitude: location.latitude, longitude: location.longitude },
      selectedPoi.coordinates
    );
  }, [selectedPoi, location]);

  // Deteksi Geofencing posko aktif di sekitar user
  const activeGeofences = useMemo(() => {
    if (!location) return [];
    return getActiveGeofences(
      { latitude: location.latitude, longitude: location.longitude },
      NYAMBAGI_POIS,
      500 // radius 500 meter
    );
  }, [location]);

  const animateMapToRegion = useCallback((region: Region, duration = 600) => {
    currentRegionRef.current = region;
    mapRef.current?.animateToRegion(region, duration);
  }, []);

  const handleZoom = useCallback(
    (factor: number) => {
      const region = currentRegionRef.current;
      animateMapToRegion(
        {
          ...region,
          latitudeDelta: clampDelta(region.latitudeDelta * factor),
          longitudeDelta: clampDelta(region.longitudeDelta * factor),
        },
        280
      );
    },
    [animateMapToRegion]
  );

  const handleCenterOnUser = useCallback(() => {
    if (location) {
      animateMapToRegion(
        {
          latitude: location.latitude,
          longitude: location.longitude,
          latitudeDelta: 0.03,
          longitudeDelta: 0.03,
        },
        800
      );
    } else {
      void refreshLocation();
    }
  }, [animateMapToRegion, location, refreshLocation]);

  const handleCenterOnMarker = useCallback(
    (poi: NyambagiPOI) => {
      animateMapToRegion(
        {
          latitude: poi.coordinates.latitude,
          longitude: poi.coordinates.longitude,
          latitudeDelta: 0.02,
          longitudeDelta: 0.02,
        },
        800
      );
    },
    [animateMapToRegion]
  );

  const handleSelectCategory = useCallback(
    (category: POICategoryFilter) => {
      setSelectedCategory(category);
      if (selectedPoi && category !== 'all' && selectedPoi.category !== category) {
        setSelectedPoi(null);
      }
    },
    [selectedPoi]
  );

  const handleSaveLocationSnapshot = useCallback(async () => {
    if (!location) {
      Alert.alert('Info', 'Belum ada data koordinat GPS yang terkunci.');
      return;
    }
    if (statusTimerRef.current) {
      clearTimeout(statusTimerRef.current);
      statusTimerRef.current = null;
    }
    try {
      const success = await SpatialStorageService.saveLocationLog(location);
      if (!isMountedRef.current) return;
      setSaveStatusMessage(
        success
          ? 'Lokasi terakhir disimpan dengan aman.'
          : 'Penyimpanan lokasi hanya tersedia di perangkat.'
      );
      statusTimerRef.current = setTimeout(() => {
        if (isMountedRef.current) {
          setSaveStatusMessage(null);
        }
        statusTimerRef.current = null;
      }, 3000);
    } catch (err) {
      console.error('Gagal menyimpan lokasi terakhir.', err);
      if (!isMountedRef.current) return;
      setSaveStatusMessage('Lokasi terakhir gagal disimpan.');
      statusTimerRef.current = setTimeout(() => {
        if (isMountedRef.current) {
          setSaveStatusMessage(null);
        }
        statusTimerRef.current = null;
      }, 3000);
    }
  }, [location]);

  // Garis lurus (Polyline) antara posisi user dan target bantuan
  const polylineCoordinates = useMemo(() => {
    if (!selectedPoi || !location || !showPolyline) return [];
    return [
      { latitude: location.latitude, longitude: location.longitude },
      selectedPoi.coordinates,
    ];
  }, [selectedPoi, location, showPolyline]);

  const mapPadding = useMemo(
    () => ({
      top: isLandscape ? Math.max(78, insets.top + 68) : Math.max(118, insets.top + 104),
      right: isLandscape ? Math.max(64, insets.right + 56) : Math.max(64, insets.right + 52),
      bottom: selectedPoi && !isLandscape ? Math.min(230, Math.round(height * 0.34)) : Math.max(16, insets.bottom + 8),
      left: Math.max(12, insets.left + 8),
    }),
    [height, insets.bottom, insets.left, insets.right, insets.top, isLandscape, selectedPoi]
  );

  const headerContainerPosition = isLandscape
    ? {
        top: Math.max(10, insets.top + 6),
        left: Math.max(16, insets.left + 12),
        width: Math.min(480, Math.round(width * 0.56)),
      }
    : {
        top: Math.max(12, insets.top + 6),
        left: Math.max(16, insets.left + 12),
        right: Math.max(16, insets.right + 12),
      };

  const fabGroupPosition = isLandscape
    ? {
        top: Math.max(10, insets.top + 6),
        right: Math.max(16, insets.right + 12),
        maxWidth: Math.max(150, Math.round(width * 0.36)),
        flexDirection: 'row' as const,
        flexWrap: 'wrap' as const,
        justifyContent: 'flex-end' as const,
      }
    : {
        top: Math.max(146, insets.top + 134),
        right: Math.max(16, insets.right + 12),
        flexDirection: 'column' as const,
      };

  return (
    <View style={[styles.container, { width, height }]}>
      <MapView
        ref={mapRef}
        style={[styles.map, { width, height }]}
        provider={Platform.OS === 'android' ? PROVIDER_GOOGLE : undefined}
        initialRegion={DEFAULT_COORDINATE}
        mapPadding={mapPadding}
        onRegionChangeComplete={(region) => {
          currentRegionRef.current = region;
        }}
        showsCompass
        showsScale
        toolbarEnabled={false}
        accessibilityLabel="Peta interaktif titik distribusi bantuan NyamBagi">
        {/* Custom Marker Posisi Pengguna */}
        {location && <UserMapMarker location={location} />}

        {/* Custom Markers Titik Distribusi Nyambagi */}
        {filteredPois.map((poi) => (
          <CustomMapMarker
            key={poi.id}
            poi={poi}
            isSelected={selectedPoi?.id === poi.id}
            onPress={(clicked) => setSelectedPoi(clicked)}
          />
        ))}

        {/* Lingkaran Visual Geofencing Radius Posko Bantuan */}
        {selectedPoi && showGeofenceCircle && (
          <Circle
            center={selectedPoi.coordinates}
            radius={500}
            fillColor="rgba(37, 99, 235, 0.15)"
            strokeColor="#2563EB"
            strokeWidth={2}
          />
        )}

        {/* Garis Lurus Kalkulasi Jarak Haversine */}
        {polylineCoordinates.length === 2 && (
          <Polyline
            coordinates={polylineCoordinates}
            strokeColor="#2563EB"
            strokeWidth={3}
            lineDashPattern={[6, 4]}
          />
        )}
      </MapView>

      {/* Floating Header, Filter Kategori & Telemetry LBS */}
      <View
        style={[styles.floatingHeaderContainer, headerContainerPosition]}
        pointerEvents="box-none">
        <View style={styles.headerGlassCard}>
          <View style={styles.headerLeft}>
            <Text style={styles.appTitleText}>Peta Nyambagi</Text>
            <View style={styles.statusIndicatorRow}>
              <View
                style={[
                  styles.statusDot,
                  { backgroundColor: isTracking ? '#22C55E' : '#EF4444' },
                ]}
              />
              <Text style={styles.statusIndicatorText}>
                {isTracking
                  ? `LBS: ${currentInterval.distanceInterval}m • ${currentInterval.timeInterval / 1000}s`
                  : 'LBS: Offline'}
              </Text>
            </View>
          </View>

          <TouchableOpacity
            style={styles.modePillButton}
            onPress={() => setShowModeSelector(!showModeSelector)}
            accessibilityRole="button"
            accessibilityLabel={`Pilih mode pelacakan GPS, saat ini ${trackingMode}`}>
            <Text style={styles.modePillText}>
              ⚙️ {trackingMode === 'adaptive' ? 'Adaptif' : trackingMode}
            </Text>
          </TouchableOpacity>
        </View>

        {/* Filter Kategori Posko */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterChipsScroll}
          style={styles.filterChipsRow}>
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

        {/* Banner Notifikasi Geofencing Aktif */}
        {activeGeofences.length > 0 && (
          <View
            style={styles.geofenceActiveBanner}
            accessibilityLabel={`Anda berada dalam radius zona bantuan ${activeGeofences[0].poi.name}`}>
            <Text style={styles.geofenceActiveText}>
              📍 Anda berada dalam radius zona bantuan:{' '}
              <Text style={styles.geofenceActiveBold}>{activeGeofences[0].poi.name}</Text>
            </Text>
          </View>
        )}

        {/* Banner Notifikasi Simpan Storage */}
        {saveStatusMessage && (
          <View style={styles.storageStatusBanner} accessibilityLabel={saveStatusMessage}>
            <Text style={styles.storageStatusText}>{saveStatusMessage}</Text>
          </View>
        )}

        {/* Mode Selector Dropdown */}
        {showModeSelector && (
          <ScrollView
            style={[
              styles.modeDropdownCard,
              { maxHeight: Math.max(130, height - 150) },
            ]}
            bounces={false}>
            <Text style={styles.dropdownTitle}>Pilih Profil Tracking Jarak:</Text>
            {(['adaptive', 'high-accuracy', 'balanced', 'passive'] as TrackingMode[]).map(
              (m) => {
                const modeLabel =
                  m === 'adaptive'
                    ? '⚡ Adaptif (Dynamic Kecepatan)'
                    : m === 'high-accuracy'
                      ? '🎯 Presisi Tinggi (2m / 1s)'
                      : m === 'balanced'
                        ? '⚖️ Seimbang (10m / 4s)'
                        : '🔋 Hemat Daya (25m / 10s)';
                return (
                  <TouchableOpacity
                    key={m}
                    style={[
                      styles.modeOptionRow,
                      trackingMode === m && styles.selectedModeOption,
                    ]}
                    onPress={() => {
                      setTrackingMode(m);
                      setShowModeSelector(false);
                    }}
                    accessibilityRole="button"
                    accessibilityState={{ selected: trackingMode === m }}
                    accessibilityLabel={`Mode pelacakan ${modeLabel}`}>
                    <Text
                      style={[
                        styles.modeOptionText,
                        trackingMode === m && styles.selectedModeOptionText,
                      ]}>
                      {modeLabel}
                    </Text>
                  </TouchableOpacity>
                );
              }
            )}
          </ScrollView>
        )}

        {/* Error / Permission Banner */}
        {error && (
          <TouchableOpacity
            style={styles.errorBanner}
            onPress={() => requestPermission()}
            accessibilityRole="button"
            accessibilityLabel={`Peringatan lokasi: ${error}. Ketuk untuk meminta izin lokasi`}>
            <Text style={styles.errorBannerText}>⚠️ {error} (Ketuk untuk izin)</Text>
          </TouchableOpacity>
        )}
      </View>

      {/* Floating Action Buttons (Zoom, Lokasi & Kontrol Peta) */}
      <View style={[styles.floatingActionButtons, fabGroupPosition]}>
        <TouchableOpacity
          style={styles.actionFab}
          onPress={() => handleZoom(0.5)}
          accessibilityRole="button"
          accessibilityLabel="Perbesar peta">
          <Text style={styles.zoomFabText}>+</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.actionFab}
          onPress={() => handleZoom(2)}
          accessibilityRole="button"
          accessibilityLabel="Perkecil peta">
          <Text style={styles.zoomFabText}>−</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.actionFab}
          onPress={handleCenterOnUser}
          accessibilityRole="button"
          accessibilityLabel="Pusatkan peta ke lokasi saya">
          <Text style={styles.actionFabIcon}>🎯</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.actionFab}
          onPress={() => setShowPolyline(!showPolyline)}
          accessibilityRole="button"
          accessibilityLabel={
            showPolyline ? 'Sembunyikan garis jarak Haversine' : 'Tampilkan garis jarak Haversine'
          }>
          <Text style={styles.actionFabIcon}>{showPolyline ? '📏' : '📐'}</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.actionFab}
          onPress={() => setShowGeofenceCircle(!showGeofenceCircle)}
          accessibilityRole="button"
          accessibilityLabel={
            showGeofenceCircle
              ? 'Sembunyikan lingkaran radius geofence'
              : 'Tampilkan lingkaran radius geofence'
          }>
          <Text style={styles.actionFabIcon}>{showGeofenceCircle ? '⭕' : '🔘'}</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.actionFab}
          onPress={handleSaveLocationSnapshot}
          accessibilityRole="button"
          accessibilityLabel="Simpan lokasi terakhir secara aman">
          <Text style={styles.actionFabIcon}>💾</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.actionFab}
          onPress={refreshLocation}
          accessibilityRole="button"
          accessibilityLabel="Segarkan koordinat GPS">
          <Text style={styles.actionFabIcon}>🔄</Text>
        </TouchableOpacity>
      </View>

      {/* Detail Card saat Marker Diklik (Animasi FadeInDown / FadeOutDown) */}
      {selectedPoi && (
        <MarkerDetailCard
          key={selectedPoi.id}
          poi={selectedPoi}
          distanceResult={selectedDistanceResult}
          onCenterOnMarker={() => handleCenterOnMarker(selectedPoi)}
          onClose={() => setSelectedPoi(null)}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  map: {
    ...StyleSheet.absoluteFill,
  },
  floatingHeaderContainer: {
    position: 'absolute',
    zIndex: 10,
  },
  headerGlassCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: 'rgba(255, 255, 255, 0.95)',
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 10,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.2,
    shadowRadius: 5,
    elevation: 5,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  headerLeft: {
    flexDirection: 'column',
    flex: 1,
    marginRight: 8,
  },
  appTitleText: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0F172A',
  },
  statusIndicatorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 2,
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  statusIndicatorText: {
    fontSize: 10,
    color: '#64748B',
    fontWeight: '600',
  },
  modePillButton: {
    backgroundColor: '#EFF6FF',
    borderRadius: 20,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: '#BFDBFE',
  },
  modePillText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#2563EB',
  },
  filterChipsRow: {
    marginTop: 8,
  },
  filterChipsScroll: {
    gap: 6,
    paddingRight: 8,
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
  geofenceActiveBanner: {
    backgroundColor: '#ECFDF5',
    borderRadius: 10,
    padding: 8,
    marginTop: 6,
    borderWidth: 1,
    borderColor: '#A7F3D0',
  },
  geofenceActiveText: {
    fontSize: 11,
    color: '#065F46',
    textAlign: 'center',
  },
  geofenceActiveBold: {
    fontWeight: '700',
  },
  storageStatusBanner: {
    backgroundColor: '#F0FDF4',
    borderRadius: 10,
    padding: 8,
    marginTop: 6,
    borderWidth: 1,
    borderColor: '#BBF7D0',
  },
  storageStatusText: {
    fontSize: 11,
    color: '#15803D',
    textAlign: 'center',
    fontWeight: '600',
  },
  modeDropdownCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    marginTop: 8,
    padding: 10,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 6,
    elevation: 7,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  dropdownTitle: {
    fontSize: 11,
    fontWeight: '700',
    color: '#475569',
    marginBottom: 6,
  },
  modeOptionRow: {
    paddingVertical: 7,
    paddingHorizontal: 8,
    borderRadius: 6,
  },
  selectedModeOption: {
    backgroundColor: '#EFF6FF',
  },
  modeOptionText: {
    fontSize: 12,
    color: '#334155',
  },
  selectedModeOptionText: {
    color: '#2563EB',
    fontWeight: '700',
  },
  errorBanner: {
    backgroundColor: '#FEE2E2',
    borderRadius: 8,
    padding: 8,
    marginTop: 6,
    borderWidth: 1,
    borderColor: '#FECACA',
  },
  errorBannerText: {
    fontSize: 11,
    color: '#991B1B',
    textAlign: 'center',
  },
  floatingActionButtons: {
    position: 'absolute',
    gap: 8,
    zIndex: 8,
  },
  actionFab: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
    elevation: 5,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  actionFabIcon: {
    fontSize: 17,
  },
  zoomFabText: {
    fontSize: 20,
    fontWeight: '700',
    color: '#0F172A',
    lineHeight: 22,
  },
});