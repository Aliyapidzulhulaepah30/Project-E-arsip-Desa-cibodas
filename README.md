# E-ARSIP — Sistem Arsip Kelurahan

Aplikasi Next.js 16 + Supabase untuk registrasi surat (Modul A) dan pengarsipan
fisik/digital (Modul B).

- Modul A: `/modul-a` — registrasi, kelengkapan, dan verifikasi surat.
- Modul B: `/modul-b` — antrean arsip, map/sekat, barcode, berkas digital, dan
  pencarian arsip.

## Menjalankan proyek

```bash
npm install
npm run dev
```

Buat `.env.local` di root berisi kredensial project Supabase:

```env
NEXT_PUBLIC_SUPABASE_URL=...
NEXT_PUBLIC_SUPABASE_ANON_KEY=...
```

Jangan pernah memakai service role key di sisi klien. Detail skema dan RLS ada
di [`supabase/SCHEMA_NOTES.md`](supabase/SCHEMA_NOTES.md).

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
