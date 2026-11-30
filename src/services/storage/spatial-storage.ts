import * as SecureStore from 'expo-secure-store';
import * as FileSystem from 'expo-file-system/legacy';
import { Platform } from 'react-native';

import type { NyambagiCategory, NyambagiPOI, UserLocation } from '@/types/location';

const STORAGE_DIR = FileSystem.documentDirectory;
const LOCATION_SNAPSHOT_KEY = 'nyambagi.location.latest.v1';
const CACHE_POI_FILE = STORAGE_DIR ? `${STORAGE_DIR}nyambagi_poi_cache.json` : null;

function isCoordinates(value: unknown): value is { latitude: number; longitude: number } {
  return (
    typeof value === 'object' &&
    value !== null &&
    'latitude' in value &&
    typeof value.latitude === 'number' &&
    Number.isFinite(value.latitude) &&
    value.latitude >= -90 &&
    value.latitude <= 90 &&
    'longitude' in value &&
    typeof value.longitude === 'number' &&
    Number.isFinite(value.longitude) &&
    value.longitude >= -180 &&
    value.longitude <= 180
  );
}

function isNyambagiCategory(value: unknown): value is NyambagiCategory {
  return (
    value === 'sembako' ||
    value === 'medis' ||
    value === 'pakaian' ||
    value === 'makanan_siap_saji' ||
    value === 'posko_utama'
  );
}

function isUserLocation(value: unknown): value is UserLocation {
  return (
    isCoordinates(value) &&
    'accuracy' in value &&
    (value.accuracy === null ||
      (typeof value.accuracy === 'number' && Number.isFinite(value.accuracy))) &&
    'altitude' in value &&
    (value.altitude === null ||
      (typeof value.altitude === 'number' && Number.isFinite(value.altitude))) &&
    'heading' in value &&
    (value.heading === null ||
      (typeof value.heading === 'number' && Number.isFinite(value.heading))) &&
    'speed' in value &&
    (value.speed === null || (typeof value.speed === 'number' && Number.isFinite(value.speed))) &&
    'timestamp' in value &&
    typeof value.timestamp === 'number' &&
    Number.isFinite(value.timestamp)
  );
}

function isNyambagiPOI(value: unknown): value is NyambagiPOI {
  return (
    typeof value === 'object' &&
    value !== null &&
    'id' in value &&
    typeof value.id === 'string' &&
    'name' in value &&
    typeof value.name === 'string' &&
    'category' in value &&
    isNyambagiCategory(value.category) &&
    'description' in value &&
    typeof value.description === 'string' &&
    'coordinates' in value &&
    isCoordinates(value.coordinates) &&
    'address' in value &&
    typeof value.address === 'string' &&
    'stockStatus' in value &&
    (value.stockStatus === 'available' ||
      value.stockStatus === 'limited' ||
      value.stockStatus === 'depleted') &&
    (!('contactPerson' in value) || typeof value.contactPerson === 'string')
  );
}

export class SpatialStorageService {
  public static async saveLocationSnapshot(location: UserLocation): Promise<boolean> {
    if (Platform.OS === 'web' || !STORAGE_DIR) {
      return false;
    }

    await SecureStore.setItemAsync(LOCATION_SNAPSHOT_KEY, JSON.stringify(location), {
      keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK,
    });
    return true;
  }

  public static async loadLocationSnapshot(): Promise<UserLocation | null> {
    if (Platform.OS === 'web' || !STORAGE_DIR) {
      return null;
    }

    const storedLocation = await SecureStore.getItemAsync(LOCATION_SNAPSHOT_KEY);
    if (storedLocation === null) {
      return null;
    }

    let parsedLocation: unknown;
    try {
      parsedLocation = JSON.parse(storedLocation);
    } catch {
      throw new Error('Saved location snapshot is not valid JSON.');
    }

    if (!isUserLocation(parsedLocation)) {
      throw new Error('Saved location snapshot has an invalid format.');
    }

    return parsedLocation;
  }

  public static async cachePOIsLocally(pois: NyambagiPOI[]): Promise<boolean> {
    if (Platform.OS === 'web' || !CACHE_POI_FILE) {
      return false;
    }

    await FileSystem.writeAsStringAsync(CACHE_POI_FILE, JSON.stringify(pois), {
      encoding: FileSystem.EncodingType.UTF8,
    });
    return true;
  }

  public static async loadCachedPOIs(): Promise<NyambagiPOI[] | null> {
    if (Platform.OS === 'web' || !CACHE_POI_FILE) {
      return null;
    }

    const info = await FileSystem.getInfoAsync(CACHE_POI_FILE);
    if (!info.exists) {
      return null;
    }

    const content = await FileSystem.readAsStringAsync(CACHE_POI_FILE, {
      encoding: FileSystem.EncodingType.UTF8,
    });

    let parsedPOIs: unknown;
    try {
      parsedPOIs = JSON.parse(content);
    } catch {
      throw new Error('Cached distribution points are not valid JSON.');
    }

    if (!Array.isArray(parsedPOIs)) {
      throw new Error('Cached distribution points have an invalid format.');
    }

    const validPOIs = parsedPOIs.filter(isNyambagiPOI);
    if (validPOIs.length !== parsedPOIs.length) {
      throw new Error('Cached distribution points contain invalid entries.');
    }

    return validPOIs;
  }

  public static async clearStorage(): Promise<void> {
    if (Platform.OS === 'web') {
      return;
    }

    await SecureStore.deleteItemAsync(LOCATION_SNAPSHOT_KEY);

    if (!CACHE_POI_FILE) {
      return;
    }

    const info = await FileSystem.getInfoAsync(CACHE_POI_FILE);
    if (info.exists) {
      await FileSystem.deleteAsync(CACHE_POI_FILE, { idempotent: true });
    }
  }
}
