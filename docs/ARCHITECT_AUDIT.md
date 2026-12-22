# Audit Arsitektur & Keamanan — Milestone 5

Tanggal audit: 22 Desember 2026  
Peran: Anggota 1 — Lead System Architect & Security Engineer

## Check 1 — Explicit Error Handling & Permissions

| File | Status | Catatan audit |
|---|---|---|
| [`src/stores/auth-store.ts`](../src/stores/auth-store.ts) | **Lulus** | Semua operasi async SecureStore ditunggu (`await`). Hydration menyimpan status dan pesan error, lalu meneruskan error ke pemanggil. Save/delete baru memperbarui state setelah penyimpanan berhasil; error tidak disamarkan. NIK divalidasi sebagai 16 digit. |
| [`src/services/secure-storage.ts`](../src/services/secure-storage.ts) | **Lulus** | Platform web ditolak sebelum pemanggilan SecureStore. Kegagalan read/write/delete ditangkap dan dilempar kembali dengan konteks operasi dan key; nilai rahasia tidak dimasukkan ke pesan error. |
| [`src/services/secure-session.ts`](../src/services/secure-session.ts) | **Lulus** | JSON rusak dan format sesi tidak valid ditolak eksplisit. Token akses kosong ditolak saat menyimpan sesi. Error storage diteruskan ke auth store. |
| [`src/stores/inventory-store.ts`](../src/stores/inventory-store.ts) | **Lulus setelah refaktor kecil** | Perubahan item memakai setter Zustand dan menghasilkan array baru; `replaceInventory` menyalin input array. Error rehidrasi AsyncStorage dicatat di callback `onRehydrateStorage`; error penulisan ditangkap, dicatat, dan tersedia pada `persistenceError` tanpa rejection yang tidak tertangani. Tidak ada credential/API key hard-coded. |
| [`src/stores/location-store.ts`](../src/stores/location-store.ts) | **Lulus** | Aksi koordinat memperbarui state melalui setter Zustand, tanpa mutasi langsung. Tidak ada operasi async atau credential hard-coded. |
| [`src/stores/network-store.ts`](../src/stores/network-store.ts) | **Lulus** | Aksi koneksi/sinkronisasi mengubah state melalui setter Zustand, tanpa mutasi langsung. Tidak ada operasi async atau credential hard-coded. |

**Ringkasan:** tidak ditemukan mutasi langsung pada state store, literal credential/API key, atau error SecureStore yang ditelan. Refaktor kecil pada inventory memastikan input array tidak dibagi sebagai referensi state dan kegagalan penulisan AsyncStorage tercatat serta dapat diperiksa melalui state.

## Check 2 — Graceful Fallbacks & Skeleton UI

| Komponen/layanan | Status | Catatan |
|---|---|---|
| [`OfflineStatusBanner`](../src/components/ui/offline-status-banner.tsx) | **Lulus** | Menunjukkan kondisi kosong/offline/cache kedaluwarsa/gagal sinkronisasi; menyediakan tombol coba lagi bila callback diberikan. Digunakan di [`src/app/index.tsx`](../src/app/index.tsx). |
| [`FoodCardSkeleton`](../src/components/ui/skeleton-loader.tsx) | **Lulus** | Placeholder kartu dipakai saat pemuatan daftar makanan; animasi pulse menghormati preferensi reduced motion. |
| [`SandboxStorageService`](../src/services/storage/sandbox-storage.ts) | **Lulus** | Cache lokal memiliki TTL serta waktu simpan. Data cache dibaca kembali sebagai fallback offline; kegagalan operasi dicatat dan menghasilkan fallback aman sesuai jenis operasi. Web tidak mengakses penyimpanan sandbox native. |
| [`offline-food-pipeline.ts`](../src/services/storage/offline-food-pipeline.ts) | **Lulus** | Hydrate cache meneruskan data, waktu cache, dan status stale ke state pipeline. |
| [`realtime-food-stream.ts`](../src/services/sync/realtime-food-stream.ts) | **Lulus** | Memiliki fallback ke daftar cache jika sumber realtime tidak tersedia. |

## Check 3 — Unsubscribe & Cleanup / Zero Memory Leak

Hook React yang memiliki cleanup effect:

| Hook | Cleanup |
|---|---|
| [`use-offline-food-listings.ts`](../src/hooks/use-offline-food-listings.ts) | Menandai effect tidak aktif dan unsubscribe subscription state, filter, serta realtime RxJS. |
| [`use-location-tracking.ts`](../src/hooks/use-location-tracking.ts) | Unsubscribe stream RxJS dan menghapus native location watcher saat unmount. Generation guard mencegah watcher yang pendaftarannya selesai terlambat tetap berjalan. |
| [`use-just-in-time-permission.ts`](../src/hooks/use-just-in-time-permission.ts) | Menandai effect tidak aktif agar hasil pemeriksaan izin yang terlambat tidak memperbarui state. |

Cleanup non-hook yang turut diaudit: teardown Observable di [`realtime-food-stream.ts`](../src/services/sync/realtime-food-stream.ts) menutup WebSocket; efek animasi `SkeletonBox` di [`skeleton-loader.tsx`](../src/components/ui/skeleton-loader.tsx) membatalkan animasi.

## Lampiran — Contoh Master Prompting Antigravity IDE (M1–M4)

Contoh berikut disusun dari cakupan milestone dan riwayat commit proyek sebagai contoh prompt yang dapat dipakai pada Antigravity IDE. Ini bukan transkrip prompt historis; arsip prompt asli M1–M4 tidak tersedia di repository atau riwayat sesi yang dapat diakses.

1. **M1 — Lokasi, peta, dan inventaris:** “Terapkan pelacakan lokasi dengan izin runtime, hitung jarak menggunakan Haversine, dan tampilkan lokasi serta daftar bantuan di peta dan layar inventaris. Pisahkan layanan, hook, tipe, dan UI mengikuti struktur proyek; jaga kompatibilitas web/native dan jangan menaruh secret di kode. Jalankan pemeriksaan TypeScript dan lint, lalu laporkan file serta hasilnya.”
2. **M2 — Penyimpanan offline dan izin:** “Tambahkan penyimpanan sandbox offline-first dengan cache yang memiliki TTL, alur permintaan izin just-in-time dengan rationale, dan penanganan kegagalan yang terlihat serta aman. Tolak akses storage native pada web, jangan menelan error, dan batasi perubahan pada layanan storage/permission serta hook yang diperlukan. Jalankan pemeriksaan TypeScript dan lint.”
3. **M3 — State dan realtime:** “Satukan status koneksi/sinkronisasi dalam Zustand dan kontrak event realtime dalam tipe bersama. Terapkan event inventaris secara immutable, gunakan cache sebagai fallback offline, dan bersihkan semua subscription pada unmount. Jangan ubah layanan storage/realtime atau layar yang tidak terkait; jalankan typecheck dan lint.”
4. **M4 — Layout adaptif dan aksesibilitas:** “Perbaiki layout peta untuk portrait/landscape dengan safe area, animasi transisi marker yang ringan, serta label aksesibilitas. Pertahankan perilaku platform web/native dan batasi perubahan ke file layout/peta/komponen peta yang terkait. Jalankan typecheck dan lint.”

## Catatan etika rekayasa AIK untuk Bab IV

- **Ikhlas:** gunakan AI sebagai alat bantu untuk memberi manfaat bagi pengguna, bukan menggantikan pertimbangan dan tanggung jawab pengembang.
- **Itqan:** verifikasi keluaran AI melalui pembacaan kode, pemeriksaan keamanan, dan pengujian; jangan menganggap jawaban AI benar tanpa bukti.
- **Amanah:** lindungi data pengguna dan rahasia, transparan terhadap keterbatasan bukti maupun hasil validasi, serta bertanggung jawab atas kode yang dirilis.

## Verifikasi akhir

- `npx tsc --noEmit` — **lulus, 0 error**.
- `npx expo lint` — **lulus, 0 error**. Konfigurasi ESLint memetakan alias TypeScript proyek melalui `tsconfig.json`.
