# PRD — Modul 2: Pengarsipan Surat (E-Arsip Kelurahan)

> Di dokumen ini "Modul 1" = **Modul A** di kode (`/modul-a`, registrasi surat) dan
> "Modul 2" = **Modul B** di kode (`/modul-b`, pengarsipan surat).
> Baca bersama `design.md` (rancangan teknis) dan `task.md` (urutan pengerjaan).

## 1. Latar belakang

Kelurahan menyimpan surat fisik di dalam **map** (satu map untuk surat masuk, satu untuk
surat keluar). Di dalam map ada **sekat bulan** (Januari–Desember). Saat ini mencari surat
harus membuka map dan membolak-balik sekat. Modul 1 sudah menangani registrasi surat
(nomor register, data pemohon, status registrasi sampai `terverifikasi`). Modul 2 menangani
apa yang terjadi **setelah** surat terverifikasi: ditaruh di mana secara fisik, dan
bagaimana ditemukan kembali dengan cepat.

## 2. Tujuan

1. Setiap sekat bulan punya **barcode**; satu kali scan langsung menampilkan semua surat
   yang tersimpan di sekat itu.
2. Setiap surat tercatat **lokasi fisiknya** (jenis map + tahun + bulan, plus lemari/rak
   bila perlu).
3. Setiap surat bisa punya **berkas digital** (hasil scan PDF/foto) yang diunggah dan
   dibuka dari sistem.
4. Staf bisa **mencari** surat lewat scan barcode, nomor register, nama, atau NIK, lalu
   tahu persis harus mengambilnya di map/sekat mana.

## 3. Pengguna

| Peran | Hak di Modul 2 |
|---|---|
| Staf (`profiles.role = 'staf'`) | Lihat, arsipkan, pindahkan, unggah berkas, scan, cetak barcode, catat pinjam/kembali |
| Admin (`profiles.role = 'admin'`) | Semua hak staf + hapus berkas/lokasi + nonaktifkan lokasi |

Login memakai Supabase Auth yang sudah ada dari Modul 1.

## 4. Ruang lingkup

### Termasuk (v1)
- Master **lokasi**: map masuk/keluar × tahun × bulan, dibuat otomatis per tahun.
- **Cetak label barcode** per sekat (dan opsional per map).
- **Pengarsipan**: memilih surat berstatus `terverifikasi`, menetapkan sekat, mencatat log.
- **Pindah lokasi** surat yang salah taruh.
- **Upload berkas digital** (satu atau beberapa file per surat), pratinjau, unduh.
- **Halaman scan**: dukung scanner USB (bertindak seperti keyboard) dan kamera HP.
- **Pencarian & daftar arsip** dengan filter.
- **Riwayat** per surat (memakai `document_logs`).
- Dashboard ringkas Modul 2.

### Tidak termasuk (v1)
- Mengubah data registrasi (itu milik Modul 1).
- OCR / pembacaan isi surat otomatis.
- Barcode per surat (kolom `documents.qr_code` dicadangkan untuk fase berikutnya).
- Notifikasi, jadwal retensi/pemusnahan arsip, tanda tangan digital.
- Aplikasi mobile native.

## 5. Konsep inti

**Lokasi = satu sekat bulan.** Satu baris `locations` mewakili satu sekat, mis.
"Map Surat Masuk · 2026 · Maret". Kode barcode-nya unik: `MSK-2026-03`.

- Format kode: `MSK-{tahun}-{bulan 2 digit}` untuk surat masuk, `KLR-{tahun}-{bulan 2 digit}`
  untuk surat keluar. Contoh: `KLR-2026-11`.
- Prefix sengaja bukan "SM"/"SK" supaya tidak tertukar dengan singkatan "SK" (surat
  keterangan) yang dipakai di Modul 1.
- Barcode hanya menyimpan **kode teks**, bukan URL, supaya tetap valid jika domain berubah
  dan mudah dibaca scanner murah.

**Surat masuk vs keluar** tidak ada sebagai kolom di `documents`. Arah ditentukan oleh
sekat yang dipilih saat pengarsipan (sekat di Map Masuk atau Map Keluar). Dengan begitu
tabel Modul 1 tidak perlu diubah.

**Bulan sekat** default-nya diambil dari `documents.tanggal`, tetapi staf boleh mengubahnya
(surat bisa diarsipkan di sekat bulan yang berbeda dari tanggal registrasi).

## 6. Alur utama

### A. Persiapan tahunan (admin/staf)
1. Buka **Lokasi → Buat map tahun baru**, pilih tahun.
2. Sistem membuat 24 sekat (12 masuk + 12 keluar) dengan kode otomatis.
3. Buka **Cetak label**, cetak, tempel barcode di sekat bulan masing-masing.

### B. Mengarsipkan surat
1. Surat selesai di Modul 1 (status `terverifikasi`) → muncul di **Antrean arsip**.
2. Staf memilih surat → pilih jenis map (masuk/keluar), tahun, bulan (terisi default).
   Alternatif lebih cepat: **scan barcode sekat** dulu, lalu pilih surat yang masuk ke sekat itu.
3. Simpan → `documents.lokasi_id` terisi, log `arsip` tercatat.
4. (Opsional di langkah yang sama) unggah berkas hasil scan surat.
5. Staf menaruh surat fisik di sekat yang ditunjuk layar.

### C. Mencari surat
1. Buka **Scan / Cari**.
2. Scan barcode sekat → daftar surat di sekat itu. Atau ketik nomor register / nama / NIK.
3. Buka detail → lihat lokasi fisik, berkas digital, riwayat.

### D. Pinjam dan kembali (should-have)
Staf menandai surat `dipinjam` (isi nama peminjam), lalu `tersedia` saat kembali. Keduanya
masuk `document_logs`.

## 7. Kebutuhan fungsional

Prioritas: **M** = wajib v1, **S** = sebaiknya ada, **C** = bila waktu cukup.

| ID | Kebutuhan | Prioritas |
|---|---|---|
| F-01 | Buat sekat satu tahun sekaligus (24 baris) tanpa duplikat | M |
| F-02 | Daftar lokasi dengan filter tahun & jenis map, tampil jumlah surat per sekat | M |
| F-03 | Halaman detail sekat: barcode, kode, lemari/rak, daftar surat di dalamnya | M |
| F-04 | Cetak label barcode (tata letak A4, banyak label per lembar), pilih per tahun/jenis | M |
| F-05 | Antrean arsip: surat `terverifikasi` yang `lokasi_id`-nya masih kosong | M |
| F-06 | Form arsipkan: pilih sekat, default bulan dari tanggal surat | M |
| F-07 | Pindah lokasi dengan alasan; log `pindah` mencatat lokasi lama → baru | M |
| F-08 | Upload berkas PDF/JPG/PNG langsung dari browser ke penyimpanan privat | M |
| F-09 | Lihat/unduh berkas lewat tautan bertanda tangan yang kedaluwarsa singkat | M |
| F-10 | Halaman scan: input otomatis fokus, Enter untuk submit (scanner USB) | M |
| F-11 | Scan lewat kamera HP/laptop dengan fallback input manual | S |
| F-12 | Hasil scan: kode sekat → halaman sekat; nomor register → detail surat; selain itu → pencarian | M |
| F-13 | Daftar arsip dengan pencarian (no. register, nomor surat, nama, NIK) dan filter (jenis surat, jenis map, tahun, bulan, status) | M |
| F-14 | Detail arsip: data registrasi (baca saja), lokasi, berkas, riwayat | M |
| F-15 | Pinjam / kembali + nama peminjam di log | S |
| F-16 | Tandai `hilang` dengan catatan | C |
| F-17 | Dashboard: jumlah surat belum diarsipkan, sudah diarsipkan, dipinjam, sekat terisi | S |
| F-18 | Hapus berkas (admin) | S |
| F-19 | Cetak label tunggal untuk satu sekat dari halaman detail sekat | S |
| F-20 | Barcode per surat memakai `documents.qr_code` | C |

## 8. Kebutuhan non-fungsional

- **Keamanan data pribadi.** Dokumen berisi NIK, alamat, no. KK. Bucket penyimpanan
  **privat**, akses lewat signed URL. Role `anon` tidak punya akses (mengikuti pola
  `schema.sql`).
- **Otorisasi.** Semua halaman `/modul-b` butuh login. Hapus hanya admin.
- **Kompatibilitas Modul 1.** Modul 2 hanya menulis kolom milik Modul B di `documents`
  (`status`, `lokasi_id`, `file_url`, `qr_code`) dan `document_logs` dengan action
  `arsip`, `pindah`, `pinjam`, `kembali`. Kolom registrasi tidak disentuh.
- **Skema aman diulang.** File SQL idempoten dan non-destruktif seperti `schema.sql`.
- **Performa.** Daftar sekat dan pencarian merespons < 2 detik untuk ±10.000 surat
  (perlu indeks `documents.lokasi_id`).
- **Perangkat.** Utama: PC kantor + scanner USB. Tambahan: HP lewat browser (butuh HTTPS
  untuk kamera). Tampilan harus responsif.
- **Bahasa.** Seluruh antarmuka Bahasa Indonesia.
- **Batas berkas.** Maksimal 10 MB per berkas; tipe: PDF, JPG, PNG.

## 9. Kriteria penerimaan (ringkas)

1. Membuat sekat tahun 2026 menghasilkan tepat 24 baris dengan kode `MSK-2026-01` …
   `KLR-2026-12`; menjalankan ulang tidak membuat duplikat.
2. Label hasil cetak, bila di-scan, mengembalikan teks kode yang sama dan membuka halaman
   sekat yang benar.
3. Surat `terverifikasi` muncul di antrean; setelah diarsipkan hilang dari antrean dan
   muncul di sekat yang dipilih; `document_logs` bertambah satu baris `arsip`.
4. Surat yang belum `terverifikasi` tidak bisa diarsipkan (ditolak di server, bukan hanya
   disembunyikan di UI).
5. Mengunggah PDF 5 MB berhasil; file 15 MB atau `.exe` ditolak dengan pesan jelas.
6. URL berkas yang disalin dan dibuka setelah kedaluwarsa tidak lagi bisa diakses.
7. Pengguna tidak login yang membuka `/modul-b/...` diarahkan ke `/login`.
8. Pencarian nama atau NIK menemukan surat dari semua 12 jenis surat.
9. Setelah Modul 2 dipasang, alur registrasi Modul 1 tetap berjalan tanpa perubahan perilaku.

## 10. Risiko dan hal yang perlu dikonfirmasi

| # | Pertanyaan / risiko | Rencana sementara |
|---|---|---|
| 1 | Jenis surat mana yang termasuk "masuk" dan mana "keluar"? Skema tidak punya kolom arah. | Staf memilih manual saat mengarsipkan; kelurahan boleh memberi aturan default belakangan. |
| 2 | Apakah satu map dipakai per tahun, atau satu map berlanjut lintas tahun? | Diasumsikan satu map per jenis per tahun (kode memuat tahun). |
| 3 | Perlu nomor lemari/rak? | Kolom `lemari` opsional di `locations`. |
| 4 | Ukuran fisik label di sekat? | Cetak A4 dengan ukuran label yang bisa diatur; pastikan scanner bisa membaca ukuran terkecil sebelum cetak massal. |
| 5 | Tabel `locations` di Supabase asli: `SCHEMA_NOTES.md` menyebut sudah ada, tetapi `schema.sql` tidak membuatnya. | Cek dulu di dashboard (query ada di `task.md` T-0.1); SQL Modul 2 dibuat idempoten supaya aman. |
| 6 | Hapus dokumen di Modul 1 akan meninggalkan berkas yatim di storage. | Catat sebagai batasan v1; tambahkan pembersihan berkas sebelum hapus (T-8.4). |
| 7 | Scanner USB bisa mengetik karakter berbeda bila layout keyboard tidak sama. | Kode hanya memakai huruf kapital, angka, dan tanda hubung; uji dengan scanner asli sejak awal. |
