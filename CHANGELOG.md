# Riwayat Perubahan Proyek E-Arsip Desa Cibodas

Dokumen ini mencatat semua perubahan proyek dari commit pertama sampai terakhir.
Urutan dari yang paling lama ke yang terbaru.

Repositori: <https://github.com/Aliyapidzulhulaepah30/Project-E-arsip-Desa-cibodas>

---

## 1. `7136c0c` — 25 November 2026 — Initial commit - Project E-arsip Desa cibodas

Membuat kerangka awal aplikasi.

- Proyek Next.js + TypeScript + Tailwind CSS + Supabase.
- Halaman login, logout, dan pilih modul (`/pilih-modul`).
- **Modul A — Registrasi Surat**:
  - Dashboard, sidebar, dan halaman akun.
  - Formulir pendaftaran surat baru per jenis surat.
  - Daftar data surat, detail surat, dan edit surat.
  - Rekap laporan per jenis dan status.
  - Master jenis surat.
  - Nomor urut otomatis dan log aktivitas.
  - 12 jenis surat dengan 12 tabel detail di database.
- **Modul B**: halaman awal saja.
- Skema database Supabase (`supabase/schema.sql`) dan catatan skema
  (`supabase/SCHEMA_NOTES.md`).
- Komponen UI bersama: `AppShell`, `Navbar`, `Footer`, `ModuleCard`,
  `Feedback`, `SubmitButton`.
- Middleware proteksi login, README, dan logo desa.

## 2. `7fce0cf` — 25 November 2026 — Modul B Done

Melengkapi Modul B untuk pengarsipan surat.

- **Antrean Arsip** (`/modul-b/arsipkan`): surat terverifikasi yang belum ditempatkan.
- **Map & Sekat** (`/modul-b/lokasi`): 24 sekat per tahun (12 Surat Masuk, 12 Surat Keluar).
- **Cetak label sekat** berisi barcode Code 128 (`/modul-b/lokasi/cetak`).
- **Daftar Arsip** (`/modul-b/arsip`) dengan filter jenis, tahun, bulan, dan status.
- **Scan / Cari** (`/modul-b/scan`) memakai scanner barcode atau kamera.
- **Halaman sekat** (`/modul-b/s/[kode]`) untuk melihat isi sekat dari barcode.
- **Detail surat** (`/modul-b/arsip/[id]`): lokasi, berkas digital, riwayat,
  pindah lokasi, pinjam/kembali, dan tandai hilang.
- **Upload berkas digital** ke bucket privat Supabase.
- **Dashboard Modul B** dengan ringkasan jumlah surat, pinjaman, dan aktivitas.
- Pindah nama middleware dari `src/middleware.ts` ke `src/proxy.ts`.
- Dokumen baru: `design.md`, `prd.md`, `task.md`.
- README diperbarui.

## 3. `0762bd1` — 25 November 2026 — Perbaiki error Modul A dan selaraskan desain Modul B dengan Modul A

- Memperbaiki halaman Modul A yang gagal tampil karena `FeedbackProvider` belum dipasang.
- Memperbaiki `AppShell` yang rusak karena blok tombol pindah modul tidak lengkap.
- Menyamakan gaya header dan kartu Modul B dengan Modul A.
- Menambah komponen `src/components/layout/PageHeader.tsx`.
- Menampilkan logo desa di sidebar.
- Memperbaiki label modul.

## 4. `c515348` — 28 Desember 2026 — Perbaiki tampilan dan validasi E-Arsip Desa Cibodas

- Memperbarui tampilan dan validasi formulir registrasi, detail, edit, dan daftar surat.
- Rekap laporan diperbarui.
- Menambah **2 jenis surat baru**: Surat Kelahiran (`sk_kelahiran`) dan Surat
  Kematian (`sk_kematian`). Total menjadi 14 jenis surat dan 14 tabel detail.
- Menambah kolom penanda tangan surat: jabatan, nama, dan NIPD
  (`penandatangan_jabatan`, `penandatangan_nama`, `penandatangan_nipd`).
- Menambah tipe field `time`, isian otomatis hari dan pukul, serta pilihan
  agama, status perkawinan, kewarganegaraan, dan penanda tangan.
- Menambah `src/lib/nomor-register.ts` untuk menangani nomor register ganda.
- Menambah `src/lib/tanggal-hari.ts` untuk mengubah tanggal menjadi nama hari.
- Skema database dan catatan skema diperbarui.

## 5. `db9bd55` — 28 Desember 2026 — Tambah fitur akun, kelola akun, dan backup per tahun di Modul B

- **Profil Akun** di Modul A (`/modul-a/akun`) dan Modul B (`/modul-b/akun`):
  mengganti nama dan kata sandi sendiri.
- **Kelola Akun** khusus admin (`/modul-b/kelola-akun`):
  - Tambah staf baru.
  - Ubah peran staf.
  - Ubah nama akun.
  - Reset kata sandi akun.
- **Backup per Tahun** khusus admin (`/modul-b/backup`):
  - Melihat rekap surat, berkas, dan ukuran per tahun.
  - Mengunduh ZIP berisi Excel (`PANDUAN.txt`, `Ringkasan`, `Daftar Surat`,
    `Daftar Berkas`, `Riwayat Aktivitas`) dan berkas asli surat.
  - Menghapus berkas tahun lama untuk mengosongkan penyimpanan.
- Menambah akses Supabase dengan service role di server
  (`src/utils/supabase/admin.ts`).
- Menambah pustaka bantu `src/lib/backup-tahunan-modul-b.ts`, `src/lib/xlsx.ts`,
  `src/lib/zip-util.ts`.
- Menu kelola akun dan backup muncul hanya untuk admin.
- README diperbarui.

## 6. `d1f36e1` — 28 Desember 2026 — Jelaskan isi aplikasi dan kedua modul di README

- README menjelaskan cara kerja aplikasi dari pendaftaran surat sampai pengarsipan.
- README memuat daftar fitur Modul A dan Modul B serta panduan menjalankan proyek.

## 7. `dd9c2a2` — 28 Desember 2026 — Hapus ganti kata sandi dari halaman profil Modul A

- Halaman profil Modul A tidak lagi menampilkan bagian ganti kata sandi.

## 8. `f8a501b` — 28 Desember 2026 — Remove account profile and password change mention

- README tidak lagi menyebut ganti kata sandi di halaman profil.

## 9. `8277c62` — 1 Januari 2027 — Tambah master penduduk, cetak surat, dan perbaiki formulir registrasi Modul A

- **Master Data Penduduk** (`/modul-a/master/penduduk`):
  - Tambah, edit, hapus data warga.
  - Impor data penduduk dari Excel (.xlsx) atau CSV dengan NIK sebagai kunci.
  - Pencarian penduduk saat mengisi formulir surat.
- **Cetak Surat** (`/modul-a/registrasi/data/[id]/cetak`):
  - Cetak ukuran A4 dengan kop Desa Cibodas.
  - Mendukung 5 kategori surat pelayanan: Kematian, Domisili, Kelahiran,
    Tidak Mampu, dan Usaha.
- Menambah 5 kategori surat utama di `src/lib/sk-types.ts`.
- Menambah pustaka bantu:
  - `src/lib/cari-penduduk.ts`
  - `src/lib/import-penduduk.ts`
  - `src/lib/penduduk-kolom.ts`
  - `src/lib/surat-format.ts`
- Memperbarui formulir registrasi, edit, detail, daftar surat, dan rekap laporan.
- Menambah tabel `penduduk` dan tabel `sk_domisili` di skema database.
- Menambah folder `5 form surat/` berisi 7 foto contoh formulir surat.
- README dan tipe database diperbarui.

## 10. Perbaikan nomor surat otomatis

- Nomor surat tidak lagi mulai dari 001 tiap ganti tahun. Nomor lanjut dari
  nomor terakhir yang sudah dipakai.
- Nomor terakhir diambil dari nomor otomatis, nomor lama yang ditulis manual
  (mis. `474.3 / 007 / Kesra`), dan jumlah antrean surat.
- Pratinjau nomor di formulir registrasi memakai aturan yang sama dengan database.
- Nomor surat ganda di semua tahun dicegah lewat index unik bila data lama
  tidak punya duplikat.
- Perubahan ada di `supabase/schema.sql` dan
  `src/app/modul-a/registrasi/actions.ts`. Jalankan ulang `supabase/schema.sql`
  di Supabase SQL Editor agar fungsi database ikut berubah.

## 11. Sinkronisasi Surat Keterangan Tidak Mampu

- Menambah kolom `pernyataan` di tabel `sk_ktm` dan di formulir registrasi/edit.
- Cetak SKTM menampilkan kalimat pernyataan setelah tanggal surat pengantar:
  "...dan sepanjang pengetahuan serta hasil penelitian dari kantor kami bahwa
  orang tersebut Betul benar keluarga Kurang Mampu."
- Bila kolom Pernyataan kosong, cetak memakai teks bawaan
  "Betul benar keluarga Kurang Mampu".
- Jalankan ulang `supabase/schema.sql` di Supabase SQL Editor agar kolom baru ada.

## 12. Log Hapus Data dengan Alasan (Keamanan Data)

- Menambah tabel `log_hapus` di database untuk menyimpan jejak permanen
  setiap penghapusan data. Log tidak ikut terhapus saat data dihapus.
- Setiap penghapusan wajib mengisi **alasan** (minimal 5 karakter) lewat
  dialog konfirmasi.
- Log mencatat: akun yang menghapus (nama dan email), judul data yang
  dihapus, rincian data, alasan, dan waktu penghapusan.
- Pelaku diambil dari sesi login di database lewat fungsi `catat_hapus`,
  jadi tidak bisa dipalsukan dari aplikasi. Log tidak bisa diubah atau
  dihapus dari aplikasi.
- Semua akun yang login bisa membaca log lewat halaman **Log Hapus Data**
  (`/log-hapus`). Menu tersedia di sidebar Modul A dan Modul B.
- Penghapusan yang dicatat: data surat (Modul A), data penduduk, berkas
  digital (Modul B), dan berkas arsip per tahun (Backup).
- Admin dan staf sama-sama boleh menghapus data. Aturan DELETE di RLS
  database diubah dari khusus admin menjadi semua akun yang login.
- Cek peran di server action penghapusan dihapus. Semua akun yang sudah
  login boleh menghapus, jadi akun staf tidak lagi ditolak dengan pesan
  "Anda tidak punya hak" walau baris profilnya belum ada atau perannya beda.
- Halaman Backup Data dan unduh backup bisa dibuka semua akun yang login
  agar staf bisa menghapus berkas per tahun. Kelola Akun tetap khusus admin.
- Halaman **Log Hapus Data** kini menampilkan daftar per baris (waktu, jenis,
  data, dihapus oleh, alasan, status). Klik baris atau tombol **Lihat** untuk
  membuka rincian lengkap catatan.
- Data yang dihapus kini disimpan salinan lengkapnya di kolom `data_lengkap`
  pada `log_hapus`. Data penduduk dan data surat (beserta rincian dan log
  surat) bisa dipulihkan kembali lewat tombol **Pulihkan Data** di halaman log.
- Status pemulihan dicatat lewat fungsi `catat_pulih` (`dipulihkan_pada`,
  `dipulihkan_oleh`).
- Berkas digital dan berkas arsip tahunan tidak bisa dipulihkan karena berkas
  fisiknya sudah dihapus dari penyimpanan. Catatan lama sebelum perubahan ini
  belum punya salinan lengkap sehingga belum bisa dipulihkan.
- Catatan log yang datanya sudah dipulihkan langsung dihapus dari `log_hapus`
  sehingga log tidak menumpuk. Catatan lama yang sudah berstatus dipulihkan
  juga tidak ditampilkan lagi di daftar.
- Status registrasi kini otomatis mengikuti kelengkapan isian formulir:
  **Lengkap** bila semua kolom terisi, **Belum Lengkap** bila ada satu kolom
  saja yang kosong. Di halaman registrasi baru dan edit, status tampil
  otomatis beserta daftar kolom yang belum diisi. Pilihan
  Terverifikasi tetap manual dan hanya bisa dipilih saat isian sudah lengkap.
  Perubahan ada di `src/lib/kelengkapan-surat.ts`,
  `src/app/modul-a/registrasi/actions.ts`,
  `src/app/modul-a/registrasi/baru/page.tsx`, dan
  `src/app/modul-a/registrasi/data/[id]/edit/page.tsx`.
- Jalankan ulang `supabase/schema.sql` di Supabase SQL Editor agar tabel
  `log_hapus`, fungsi `catat_hapus` versi baru, `catat_pulih`, dan kolom
  pemulihan tersedia.

---

## Ringkasan

| Tanggal | Jumlah commit | Isi utama |
| --- | --- | --- |
| 25 Nov 2026 | 3 | Kerangka aplikasi, Modul A, Modul B, dan perbaikan awal |
| 28 Des 2026 | 5 | Validasi, 2 jenis surat baru, akun, kelola akun, backup, README |
| 1 Jan 2027 | 2 | Master penduduk, cetak surat, 5 kategori surat utama, perbaikan nomor surat |
