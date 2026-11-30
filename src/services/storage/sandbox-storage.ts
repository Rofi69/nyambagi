import { Platform } from 'react-native';
import { Directory, File, Paths } from 'expo-file-system';

export type SandboxSubdir = 'cache' | 'media' | 'documents';

export interface CachedPayload<T> {
  data: T;
  cachedAt: number;
}

export interface CacheReadResult<T> {
  data: T;
  cachedAt: number;
  isStale: boolean;
}

const SANDBOX_ROOT_NAME = 'nyambagi_sandbox';
const DEFAULT_CACHE_TTL_MS = 1000 * 60 * 30; // 30 menit

function isSandboxSupported(): boolean {
  return Platform.OS !== 'web';
}

function getSandboxRoot(): Directory {
  return new Directory(Paths.document, SANDBOX_ROOT_NAME);
}

function getSubdir(subdir: SandboxSubdir): Directory {
  return new Directory(getSandboxRoot(), subdir);
}

function sanitizeFilename(filename: string): string {
  return filename.replace(/[^a-zA-Z0-9._-]/g, '_');
}

/**
 * Service Scoped Storage (Expo SDK 57) berbasis `Paths.document`.
 * Peran Anggota 3: Manajemen Izin Runtime & Scoped Storage (expo-file-system).
 */
export class SandboxStorageService {
  /**
   * Memastikan direktori sandbox (`cache`, `media`, `documents`) tersedia.
   */
  public static ensureDirectories(): boolean {
    if (!isSandboxSupported()) return false;

    try {
      const root = getSandboxRoot();
      if (!root.exists) {
        root.create({ intermediates: true, idempotent: true });
      }

      const subdirs: SandboxSubdir[] = ['cache', 'media', 'documents'];
      for (const sub of subdirs) {
        const dir = getSubdir(sub);
        if (!dir.exists) {
          dir.create({ intermediates: true, idempotent: true });
        }
      }
      return true;
    } catch (error) {
      console.warn('Gagal menyiapkan direktori sandbox:', error);
      return false;
    }
  }

  /**
   * Menyimpan data JSON ke cache offline-first di dalam `documentDirectory`.
   */
  public static async writeCache<T>(key: string, data: T): Promise<boolean> {
    if (!this.ensureDirectories()) return false;

    try {
      const safeKey = sanitizeFilename(key);
      const file = new File(getSubdir('cache'), `${safeKey}.json`);
      const payload: CachedPayload<T> = {
        data,
        cachedAt: Date.now(),
      };
      file.write(JSON.stringify(payload));
      return true;
    } catch (error) {
      console.warn(`Gagal menulis cache sandbox (${key}):`, error);
      return false;
    }
  }

  /**
   * Membaca data cache offline-first beserta status kesegaran (TTL).
   */
  public static async readCache<T>(
    key: string,
    maxAgeMs: number = DEFAULT_CACHE_TTL_MS
  ): Promise<CacheReadResult<T> | null> {
    if (!isSandboxSupported()) return null;

    try {
      const safeKey = sanitizeFilename(key);
      const file = new File(getSubdir('cache'), `${safeKey}.json`);
      if (!file.exists) {
        return null;
      }

      const raw = await file.text();
      const parsed = JSON.parse(raw) as CachedPayload<T>;
      if (typeof parsed?.cachedAt !== 'number' || !('data' in parsed)) {
        return null;
      }

      return {
        data: parsed.data,
        cachedAt: parsed.cachedAt,
        isStale: Date.now() - parsed.cachedAt > maxAgeMs,
      };
    } catch (error) {
      console.warn(`Gagal membaca cache sandbox (${key}):`, error);
      return null;
    }
  }

  /**
   * Menyimpan dokumen atau media lokal di dalam sandbox aplikasi (`media` / `documents`).
   */
  public static async saveSandboxDocument(
    subdir: Extract<SandboxSubdir, 'media' | 'documents'>,
    filename: string,
    content: string
  ): Promise<string | null> {
    if (!this.ensureDirectories()) return null;

    try {
      const safeName = sanitizeFilename(filename);
      const file = new File(getSubdir(subdir), safeName);
      file.write(content);
      return file.uri;
    } catch (error) {
      console.warn(`Gagal menyimpan berkas sandbox (${filename}):`, error);
      return null;
    }
  }

  /**
   * Membaca isi berkas dokumen/media dari sandbox aplikasi.
   */
  public static async readSandboxDocument(
    subdir: Extract<SandboxSubdir, 'media' | 'documents'>,
    filename: string
  ): Promise<string | null> {
    if (!isSandboxSupported()) return null;

    try {
      const safeName = sanitizeFilename(filename);
      const file = new File(getSubdir(subdir), safeName);
      if (!file.exists) return null;
      return await file.text();
    } catch (error) {
      console.warn(`Gagal membaca berkas sandbox (${filename}):`, error);
      return null;
    }
  }

  /**
   * Mendaftar nama berkas yang tersimpan di subdirektori sandbox tertentu.
   */
  public static listSandboxFiles(subdir: SandboxSubdir): string[] {
    if (!isSandboxSupported()) return [];

    try {
      const dir = getSubdir(subdir);
      if (!dir.exists) return [];
      return dir.list().map((entry) => entry.name);
    } catch (error) {
      console.warn(`Gagal membaca daftar berkas sandbox (${subdir}):`, error);
      return [];
    }
  }

  /**
   * Menghapus seluruh isi sandbox aplikasi (mis. saat logout / reset).
   */
  public static clearSandbox(): void {
    if (!isSandboxSupported()) return;

    try {
      const root = getSandboxRoot();
      if (root.exists) {
        root.delete();
      }
    } catch (error) {
      console.warn('Gagal membersihkan direktori sandbox:', error);
    }
  }
}
