import * as Location from 'expo-location';
import { Linking, PermissionsAndroid, Platform } from 'react-native';

import { SandboxStorageService } from '@/services/storage/sandbox-storage';

export type PermissionDomain = 'location' | 'camera' | 'storage';

export type JITPermissionStatus =
  | 'undetermined'
  | 'granted'
  | 'denied'
  | 'blocked';

export interface JITPermissionInfo {
  domain: PermissionDomain;
  status: JITPermissionStatus;
  canAskAgain: boolean;
  rationaleTitle: string;
  rationaleMessage: string;
}

const RATIONALE_COPY: Record<
  PermissionDomain,
  { title: string; message: string }
> = {
  location: {
    title: 'Izin Lokasi Diperlukan',
    message:
      'NyamBagi membutuhkan akses lokasi saat fitur peta atau pencarian surplus sekitar dibuka agar jarak posko dan makanan dapat dihitung secara akurat.',
  },
  camera: {
    title: 'Izin Kamera Diperlukan',
    message:
      'NyamBagi membutuhkan akses kamera saat Anda memotret kondisi makanan surplus atau bukti serah terima di posko.',
  },
  storage: {
    title: 'Penyimpanan Sandbox Lokal',
    message:
      'NyamBagi menggunakan Scoped Storage internal aplikasi untuk menyimpan cache daftar makanan offline dan berkas bukti tanpa mengakses galeri pribadi Anda.',
  },
};

function mapExpoLocationStatus(
  res: Location.PermissionResponse
): Pick<JITPermissionInfo, 'status' | 'canAskAgain'> {
  if (res.granted || res.status === Location.PermissionStatus.GRANTED) {
    return { status: 'granted', canAskAgain: true };
  }
  if (res.status === Location.PermissionStatus.UNDETERMINED) {
    return { status: 'undetermined', canAskAgain: res.canAskAgain };
  }
  return {
    status: res.canAskAgain ? 'denied' : 'blocked',
    canAskAgain: res.canAskAgain,
  };
}

/**
 * Memeriksa status izin runtime saat ini tanpa langsung memunculkan dialog OS
 * (pola Just-In-Time Permissions).
 */
export async function checkJITPermission(
  domain: PermissionDomain
): Promise<JITPermissionInfo> {
  const rationale = RATIONALE_COPY[domain];

  if (domain === 'storage') {
    const ready =
      Platform.OS === 'web' || SandboxStorageService.ensureDirectories();
    return {
      domain,
      status: ready ? 'granted' : 'denied',
      canAskAgain: true,
      rationaleTitle: rationale.title,
      rationaleMessage: rationale.message,
    };
  }

  if (domain === 'location') {
    const res = await Location.getForegroundPermissionsAsync();
    const mapped = mapExpoLocationStatus(res);
    return {
      domain,
      ...mapped,
      rationaleTitle: rationale.title,
      rationaleMessage: rationale.message,
    };
  }

  // domain === 'camera'
  if (Platform.OS === 'android') {
    const hasPermission = await PermissionsAndroid.check(
      PermissionsAndroid.PERMISSIONS.CAMERA
    );
    return {
      domain,
      status: hasPermission ? 'granted' : 'undetermined',
      canAskAgain: true,
      rationaleTitle: rationale.title,
      rationaleMessage: rationale.message,
    };
  }

  return {
    domain,
    status: 'undetermined',
    canAskAgain: true,
    rationaleTitle: rationale.title,
    rationaleMessage: rationale.message,
  };
}

/**
 * Meminta izin runtime OS secara Just-In-Time setelah pengguna menyetujui rationale.
 */
export async function requestJITPermission(
  domain: PermissionDomain
): Promise<JITPermissionInfo> {
  const rationale = RATIONALE_COPY[domain];

  if (domain === 'storage') {
    // Scoped Storage (Paths.document) tidak memerlukan izin berbahaya READ/WRITE_EXTERNAL_STORAGE
    return checkJITPermission('storage');
  }

  if (domain === 'location') {
    const res = await Location.requestForegroundPermissionsAsync();
    const mapped = mapExpoLocationStatus(res);
    return {
      domain,
      ...mapped,
      rationaleTitle: rationale.title,
      rationaleMessage: rationale.message,
    };
  }

  // domain === 'camera'
  if (Platform.OS === 'android') {
    const result = await PermissionsAndroid.request(
      PermissionsAndroid.PERMISSIONS.CAMERA,
      {
        title: rationale.title,
        message: rationale.message,
        buttonPositive: 'Izinkan',
        buttonNegative: 'Nanti',
      }
    );

    if (result === PermissionsAndroid.RESULTS.GRANTED) {
      return {
        domain,
        status: 'granted',
        canAskAgain: true,
        rationaleTitle: rationale.title,
        rationaleMessage: rationale.message,
      };
    }

    const isBlocked = result === PermissionsAndroid.RESULTS.NEVER_ASK_AGAIN;
    return {
      domain,
      status: isBlocked ? 'blocked' : 'denied',
      canAskAgain: !isBlocked,
      rationaleTitle: rationale.title,
      rationaleMessage: rationale.message,
    };
  }

  return checkJITPermission('camera');
}

/**
 * Membuka halaman pengaturan aplikasi OS jika izin diblokir permanen.
 */
export async function openAppPermissionSettings(): Promise<void> {
  await Linking.openSettings();
}
