# E-ARSIP — Sistem Arsip Desa Cibodas

Aplikasi web untuk mengelola surat pelayanan desa, dari pendaftaran surat sampai
penyimpanan arsip fisik dan digital. Dibuat dengan Next.js 16 dan Supabase,
memakai login akun staf.

Setelah login, pengguna memilih modul di `/pilih-modul`.

## Tentang aplikasi

Seorang pemohon datang ke kantor desa dan meminta surat (surat keterangan,
surat usaha, surat pindah, dan lain-lain). Staf mencatat permintaan itu di
Modul A. Setelah surat selesai dan diverifikasi, staf memindahkan surat ke
Modul B: surat dimasukkan ke map dan sekat rak, diberi barcode, dan berkas
digitalnya diunggah. Dengan begitu surat mudah dicari lagi saat pemohon kembali
atau saat petugas perlu mencarinya.

## Modul A — Registrasi Surat (`/modul-a`)

Modul ini mencatat surat baru dan memantau prosesnya.

- Formulir pendaftaran per jenis surat, masing-masing dengan kolom isian sendiri.
- 5 kategori surat pelayanan utama sesuai form sampel: **Kematian, Domisili,
  Kelahiran, Tidak Mampu, dan Usaha**.
- **Cetak surat** A4 dengan kop Desa Cibodas (tombol "Cetak Surat" di detail dan
  daftar surat, atau `/modul-a/registrasi/data/[id]/cetak`).
- **Master data penduduk** (`/modul-a/master/penduduk`): tambah/edit/hapus warga
  dan **import data penduduk** dari Excel (.xlsx) atau CSV (NIK unik sebagai kunci).
- Nomor register otomatis dan data pemohon (nama, NIK, alamat).
- Kelengkapan berkas dan verifikasi surat oleh staf.
- Daftar surat, pencarian, dan edit data.
- Rekap jumlah surat per jenis dan per status registrasi.

> Setelah menarik perubahan ini, jalankan ulang `supabase/schema.sql` di Supabase
> Dashboard → SQL Editor (idempoten/aman diulang). File itu menambahkan tabel
> `sk_domisili`, `penduduk`, kolom baru pada 4 tabel surat, dan seed jenis surat.

Surat yang sudah terverifikasi masuk antrean Modul B.

## Modul B — Pengarsipan Surat (`/modul-b`)

Modul ini menyimpan surat fisik dan digital.

- **Antrean Arsip**: surat terverifikasi yang belum ditempatkan.
- **Map & Sekat**: 24 sekat per tahun (12 Surat Masuk, 12 Surat Keluar),
  lengkap dengan cetak label barcode.
- **Daftar Arsip**: daftar surat yang sudah diarsipkan, dengan filter jenis,
  tahun, bulan, dan status.
- **Scan / Cari**: cari surat lewat barcode sekat, nomor register, nomor surat,
  nama, atau NIK.
- **Detail surat**: lokasi sekat, berkas digital, riwayat, pindah lokasi,
  pinjam/kembali, dan tanda hilang.
- **Dashboard**: ringkasan jumlah surat, pinjaman, sekat terisi, dan aktivitas
  terbaru.
- **Khusus admin**: Kelola Akun (tambah staf, ubah peran, reset sandi) dan Backup
  per Tahun (unduh data satu tahun sebagai ZIP berisi Excel dan berkas asli, lalu
  kosongkan berkas tahun lama agar penyimpanan tidak penuh).

## Menjalankan proyek

```bash
npm install
npm run dev
```

Buat `.env.local` di root berisi kredensial project Supabase:

```env
NEXT_PUBLIC_SUPABASE_URL=...
NEXT_PUBLIC_SUPABASE_ANON_KEY=...
SUPABASE_SERVICE_ROLE_KEY=...   # khusus server; wajib untuk kelola akun staf
```

`SUPABASE_SERVICE_ROLE_KEY` diambil dari Supabase Dashboard → Project Settings →
API (service_role secret). Kunci ini **hanya untuk server** (dipakai fitur admin
Kelola Akun untuk membuat akun dan reset kata sandi) dan tidak boleh memakai
prefix `NEXT_PUBLIC_` atau diimpor ke komponen client. Bila belum diisi, halaman
Kelola Akun tetap menampilkan daftar akun tetapi tombol tambah/reset sandi
menampilkan panduan. Detail skema dan RLS ada di
[`supabase/SCHEMA_NOTES.md`](supabase/SCHEMA_NOTES.md).

Perintah pemeriksaan:

```bash
npm run lint
npx tsc --noEmit
npm run build
```

## Modul 2 — Panduan singkat

### 1. Membuat sekat tahunan

Buka **Map & Sekat** (`/modul-b/lokasi`) lalu klik **Buat map tahun…** dan pilih
tahun. Sistem membuat 24 sekat sekaligus: 12 Surat Masuk (`MSK-YYYY-MM`) dan 12
Surat Keluar (`KLR-YYYY-MM`). Prosesnya idempoten — menjalankan lagi untuk tahun
yang sama tidak membuat duplikat.

### 2. Cetak label sekat

Dari **Map & Sekat**, buka **Cetak Label** (`/modul-b/lokasi/cetak`) atau langsung
`/modul-b/lokasi/cetak?tahun=2026&jenis=masuk` (`jenis` dapat bernilai `masuk`,
`keluar`, atau `semua`). Label berisi barcode Code 128, kode sekat, jenis map,
dan bulan. Cetak di kertas A4 dengan skala 100% (jangan *fit to page*) agar
barcode tetap terbaca.

### 3. Mengarsipkan surat

1. Pastikan surat sudah **terverifikasi** di Modul A.
2. Buka **Antrean Arsip** (`/modul-b/arsipkan`), pilih surat.
3. Pilih sekat tujuan (jenis map, tahun, bulan) dan opsional unggah berkas PDF,
   JPG, atau PNG maksimal 10 MB.
4. Simpan. Surat pindah dari antrean ke **Daftar Arsip** dan aktivitasnya
   tercatat di riwayat.

Label sekat dapat dipindai lewat **Scan / Cari** (`/modul-b/scan`) untuk membuka
isi sekat. Detail surat (`/modul-b/arsip/[id]`) menampilkan data registrasi,
lokasi, berkas, riwayat, serta aksi Pindah, Pinjam/Kembali, dan Tandai hilang.

### 4. Mencari surat

- **Scan / Cari**: arahkan scanner USB/kamera ke barcode sekat, atau ketik kode
  sekat, nomor register, nomor surat, nama, atau NIK. Kode sekat membuka halaman
  sekat; nomor register yang cocok persis membuka detail surat; teks lain
  menampilkan daftar hasil pencarian.
- **Daftar Arsip** (`/modul-b/arsip`): filter jenis surat, jenis map, tahun,
  bulan, status arsip, dan pencarian teks (nomor register, nomor surat, nama,
  NIK).

Pencarian nama/NIK dilakukan di klien karena datanya tersebar di 12 tabel detail.
Bila jumlah surat melewati sekitar 2.000 baris, pindahkan pencarian ke view/RPC
server-side (tercatat di backlog `task.md`).

### 5. Berkas digital

Berkas diunggah langsung dari browser ke bucket privat `arsip-dokumen`; server
hanya mencatat metadata di `document_files`. Melihat/mengunduh memakai signed
URL 10 menit. Menghapus berkas hanya untuk admin, dan berkas utama otomatis
digeser ke berkas berikutnya bila dihapus.

### 6. Kelola akun (admin)

Buka **Kelola Akun** (`/modul-b/kelola-akun`) dari sidebar Modul B, atau langsung
di `/modul-b/kelola-akun`. Menu ini hanya muncul dan hanya bisa dibuka oleh akun
dengan `profiles.role = 'admin'`.

- **Tambah Staf**: isi nama, email, kata sandi (minimal 8 karakter), dan peran
  (Staf/Admin). Akun langsung aktif di Supabase Auth (email terkonfirmasi) dan
  profilnya tersimpan di tabel `profiles`. Butuh `SUPABASE_SERVICE_ROLE_KEY`.
- **Ubah peran**: ubah akun staf menjadi admin atau sebaliknya. Admin tidak bisa
  mengubah perannya sendiri dan admin terakhir tidak bisa diturunkan.
- **Ubah nama**: admin dapat mengubah nama lengkap akun mana pun, termasuk
  akunnya sendiri. Nama disimpan di `profiles.full_name`.
- **Reset sandi**: atur ulang kata sandi akun mana pun. Butuh
  `SUPABASE_SERVICE_ROLE_KEY`.
- **Ganti sandi sendiri**: setiap pengguna (termasuk admin) dapat mengganti
  kata sandinya lewat **Profil Akun** (`/modul-a/akun` di Modul A, `/modul-b/akun`
  di Modul B) dengan memasukkan kata
  sandi saat ini.

### 7. Backup per tahun (admin)

Tujuan backup: mengosongkan penyimpanan aplikasi bila hampir penuh karena berkas
unggahan. Halaman **Backup per Tahun** (`/modul-b/backup`) memakai bahasa
sederhana karena pengguna bukan staf IT. Halaman menampilkan satu baris total
surat, jumlah berkas, dan ruang terpakai, lalu tabel rekap per tahun urut dari
terbaru: Tahun, Surat, Berkas, Ukuran, dan tombol aksi. Tahun surat
diambil dari `documents.tanggal`; bila kosong, dari `created_at`. Tiap baris
punya dua tombol:

- **Unduh** (`/modul-b/backup/export?tahun=2025`). Isi ZIP:
  `PANDUAN.txt`, `Data Surat Tahun 2025.xlsx` (lembar `Ringkasan`,
  `Daftar Surat`, `Daftar Berkas`, `Riwayat Aktivitas`), dan semua berkas asli
  surat tahun itu di folder `berkas/<nomor surat>/`. Berkas dicari lewat
  `document_files` per surat, bukan dari prefiks folder penyimpanan. Isi dikirim
  bertahap per berkas (metode ZIP "store", tanpa kompresi ulang) sehingga server
  tidak menampung seluruh backup di memori. Semua sel Excel disimpan sebagai teks
  agar nomor register dan tanggal tidak berubah.
- **Hapus berkas** (`hapusBerkasTahun` di
  `src/app/modul-b/backup/actions.ts`, khusus admin, ada dialog konfirmasi).
  Menghapus objek berkas tahun itu dari bucket `arsip-dokumen` beserta baris
  `document_files`-nya, mengosongkan `documents.file_url`, dan mencatat riwayat
  di `document_logs`. Data surat, sekat, riwayat, dan tabel detail Modul A tidak
  dihapus, jadi surat tetap bisa dicari.

Data pendaftaran Modul A (12 tabel detail pemohon) tidak ikut backup. Halaman
meminta admin mengunduh dan membuka ZIP dulu sebelum menekan tombol hapus.
