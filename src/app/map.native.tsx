import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import {
  Alert,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import MapView, { Circle, Polyline, PROVIDER_GOOGLE } from 'react-native-maps';

import { NYAMBAGI_POIS } from '@/constants/nyambagi-poi';
import { CustomMapMarker, UserMapMarker } from '@/components/map/custom-map-marker';
import { MarkerDetailCard } from '@/components/map/marker-detail-card';
import { useLocationTracking } from '@/hooks/use-location-tracking';
import { calculateSpatialDistance } from '@/utils/spatial/haversine';
import { getActiveGeofences } from '@/utils/spatial/geofencing';
import { SpatialStorageService } from '@/services/storage/spatial-storage';
import { NyambagiPOI, TrackingMode } from '@/types/location';

// Koordinat awal default (Pusat Jakarta)
const DEFAULT_COORDINATE = {
  latitude: -6.195,
  longitude: 106.827,
  latitudeDelta: 0.09,
  longitudeDelta: 0.09,
};

export default function MapScreen() {
  const mapRef = useRef<MapView | null>(null);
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
  const [showPolyline, setShowPolyline] = useState<boolean>(true);
  const [showGeofenceCircle, setShowGeofenceCircle] = useState<boolean>(true);
  const [showModeSelector, setShowModeSelector] = useState<boolean>(false);
  const [saveStatusMessage, setSaveStatusMessage] = useState<string | null>(null);

  useFocusEffect(
    useCallback(() => {
      void startTracking();
      return stopTracking;
    }, [startTracking, stopTracking])
  );

  useEffect(() => {
    void SpatialStorageService.cachePOIsLocally(NYAMBAGI_POIS).catch((error: unknown) => {
      console.error('Gagal menyimpan cache titik distribusi.', error);
    });
  }, []);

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

  const handleCenterOnUser = () => {
    if (location && mapRef.current) {
      mapRef.current.animateToRegion(
        {
          latitude: location.latitude,
          longitude: location.longitude,
          latitudeDelta: 0.03,
          longitudeDelta: 0.03,
        },
        800
      );
    } else {
      refreshLocation();
    }
  };

  const handleCenterOnMarker = (poi: NyambagiPOI) => {
    if (mapRef.current) {
      mapRef.current.animateToRegion(
        {
          latitude: poi.coordinates.latitude,
          longitude: poi.coordinates.longitude,
          latitudeDelta: 0.02,
          longitudeDelta: 0.02,
        },
        800
      );
    }
  };

  const handleSaveLocationSnapshot = async () => {
    if (!location) {
      Alert.alert('Info', 'Belum ada data koordinat GPS yang terkunci.');
      return;
    }
    try {
      const success = await SpatialStorageService.saveLocationSnapshot(location);
      setSaveStatusMessage(
        success
          ? 'Lokasi terakhir disimpan dengan aman.'
          : 'Penyimpanan lokasi hanya tersedia di perangkat.'
      );
      setTimeout(() => setSaveStatusMessage(null), 3000);
    } catch (error) {
      console.error('Gagal menyimpan lokasi terakhir.', error);
      setSaveStatusMessage('Lokasi terakhir gagal disimpan.');
      setTimeout(() => setSaveStatusMessage(null), 3000);
    }
  };

  // Garis lurus (Polyline) antara posisi user dan target bantuan
  const polylineCoordinates = useMemo(() => {
    if (!selectedPoi || !location || !showPolyline) return [];
    return [
      { latitude: location.latitude, longitude: location.longitude },
      selectedPoi.coordinates,
    ];
  }, [selectedPoi, location, showPolyline]);

  return (
    <View style={styles.container}>
      <MapView
        ref={mapRef}
        style={styles.map}
        provider={Platform.OS === 'android' ? PROVIDER_GOOGLE : undefined}
        initialRegion={DEFAULT_COORDINATE}
        showsCompass
        showsScale
        toolbarEnabled={false}>
        {/* Custom Marker Posisi Pengguna */}
        {location && <UserMapMarker location={location} />}

        {/* Custom Markers Titik Distribusi Nyambagi */}
        {NYAMBAGI_POIS.map((poi) => (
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

      {/* Floating Header & Telemetry LBS */}
      <SafeAreaView style={styles.floatingHeaderContainer} pointerEvents="box-none">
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
            onPress={() => setShowModeSelector(!showModeSelector)}>
            <Text style={styles.modePillText}>
              ⚙️ {trackingMode === 'adaptive' ? 'Adaptif' : trackingMode}
            </Text>
          </TouchableOpacity>
        </View>

        {/* Banner Notifikasi Geofencing Aktif */}
        {activeGeofences.length > 0 && (
          <View style={styles.geofenceActiveBanner}>
            <Text style={styles.geofenceActiveText}>
              📍 Anda berada dalam radius zona bantuan:{' '}
              <Text style={styles.geofenceActiveBold}>{activeGeofences[0].poi.name}</Text>
            </Text>
          </View>
        )}

        {/* Banner Notifikasi Simpan Storage */}
        {saveStatusMessage && (
          <View style={styles.storageStatusBanner}>
            <Text style={styles.storageStatusText}>{saveStatusMessage}</Text>
          </View>
        )}

        {/* Mode Selector Dropdown */}
        {showModeSelector && (
          <View style={styles.modeDropdownCard}>
            <Text style={styles.dropdownTitle}>Pilih Profil Tracking Jarak:</Text>
            {(['adaptive', 'high-accuracy', 'balanced', 'passive'] as TrackingMode[]).map(
              (m) => (
                <TouchableOpacity
                  key={m}
                  style={[
                    styles.modeOptionRow,
                    trackingMode === m && styles.selectedModeOption,
                  ]}
                  onPress={() => {
                    setTrackingMode(m);
                    setShowModeSelector(false);
                  }}>
                  <Text
                    style={[
                      styles.modeOptionText,
                      trackingMode === m && styles.selectedModeOptionText,
                    ]}>
                    {m === 'adaptive' && '⚡ Adaptif (Dynamic Kecepatan)'}
                    {m === 'high-accuracy' && '🎯 Presisi Tinggi (2m / 1s)'}
                    {m === 'balanced' && '⚖️ Seimbang (10m / 4s)'}
                    {m === 'passive' && '🔋 Hemat Daya (25m / 10s)'}
                  </Text>
                </TouchableOpacity>
              )
            )}
          </View>
        )}

        {/* Error / Permission Banner */}
        {error && (
          <TouchableOpacity
            style={styles.errorBanner}
            onPress={() => requestPermission()}>
            <Text style={styles.errorBannerText}>⚠️ {error} (Ketuk untuk izin)</Text>
          </TouchableOpacity>
        )}
      </SafeAreaView>

      {/* Floating Action Buttons di samping kanan */}
      <View style={styles.floatingActionButtons}>
        <TouchableOpacity
          style={styles.actionFab}
          onPress={handleCenterOnUser}
          accessibilityLabel="Pusatkan Lokasi Saya">
          <Text style={styles.actionFabIcon}>🎯</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.actionFab}
          onPress={() => setShowPolyline(!showPolyline)}
          accessibilityLabel="Toggle Garis Lurus">
          <Text style={styles.actionFabIcon}>{showPolyline ? '📏' : '📐'}</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.actionFab}
          onPress={() => setShowGeofenceCircle(!showGeofenceCircle)}
          accessibilityLabel="Toggle Lingkaran Geofence">
          <Text style={styles.actionFabIcon}>{showGeofenceCircle ? '⭕' : '🔘'}</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.actionFab}
          onPress={handleSaveLocationSnapshot}
          accessibilityLabel="Simpan lokasi terakhir secara aman">
          <Text style={styles.actionFabIcon}>💾</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.actionFab}
          onPress={refreshLocation}
          accessibilityLabel="Segarkan GPS">
          <Text style={styles.actionFabIcon}>🔄</Text>
        </TouchableOpacity>
      </View>

      {/* Detail Card saat Marker Diklik */}
      {selectedPoi && (
        <MarkerDetailCard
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
    top: 12,
    left: 16,
    right: 16,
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
    right: 16,
    top: 100,
    gap: 10,
    zIndex: 8,
  },
  actionFab: {
    width: 44,
    height: 44,
    borderRadius: 22,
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
    fontSize: 18,
  },
});
