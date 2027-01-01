# Alur Sistem E-Arsip Desa Cibodas (Dari Awal sampai Akhir)

Contoh praktek: staf desa melayani warga yang meminta **Surat Keterangan
Tidak Mampu (SKTM)**, lalu surat itu diarsipkan.

---

## Tahap 0 — Masuk ke Sistem

1. Buka aplikasi, lalu masuk lewat halaman **Login** memakai email dan kata
   sandi.
2. Setelah masuk, muncul halaman **Pilih Modul**:
   - **Modul A — Registrasi Surat**: input, lengkapi, verifikasi, cetak, dan
     rekap surat.
   - **Modul B — Pengarsipan Surat**: menempatkan surat ke map/sekat, cari,
     pinjam, dan backup.
3. Pilih **Modul A** untuk mulai melayani warga.

## Tahap 1 — Siapkan Data Penduduk (Sekali di Awal)

1. Buka menu **Master Data Penduduk** (`/modul-a/master/penduduk`).
2. Klik **Impor** bila punya file Excel (.xlsx) atau CSV. Data warga masuk
   dengan NIK sebagai kunci, jadi data yang sama tidak dobel.
3. Bisa juga tambah, edit, atau hapus data warga secara manual.
4. Data ini dipakai untuk mengisi otomatis identitas pemohon saat membuat
   surat. Tidak perlu ketik ulang.

> Bila belum ada data penduduk, Tahap 1 boleh dilewati. Identitas bisa
> diketik manual.

## Tahap 2 — Daftarkan Surat Baru

1. Buka menu **Registrasi Surat Baru** (`/modul-a/registrasi/baru`).
2. Pilih jenis surat, contohnya **Surat Keterangan Tidak Mampu**.
3. Isi formulir:
   - Ketik nama warga. Sistem mencari di data penduduk.
   - Bila cocok satu orang, NIK, No. KK, dan alamat terisi otomatis.
   - Bila ada nama kembar, sistem menampilkan pilihan. Pilih orang yang benar.
   - Tanggal lahir atau tanggal kematian mengisi nama hari secara otomatis.
     Pukul lahir terisi jam sekarang.
4. Periksa **nomor surat** di pratinjau. Nomor dihitung otomatis dan lanjut
   dari nomor terakhir yang sudah dipakai. Nomor tidak mulai dari 001 tiap
   ganti tahun.
5. Untuk SKTM, isi kolom **Pernyataan**, contoh: "Betul benar keluarga Kurang
   Mampu". Bila kosong, cetak memakai teks bawaan itu.
6. Pilih penanda tangan (jabatan, nama, NIPD).
7. Klik **Simpan**. Sistem menyimpan data surat dan data detailnya ke
   database, lalu membuat nomor register. Status surat sekarang
   **Belum Lengkap**.

## Tahap 3 — Lengkapi dan Verifikasi Surat

1. Buka menu **Data Surat** (`/modul-a/registrasi/data`), lalu klik surat yang
   baru dibuat.
2. Buka halaman **Edit** bila ada isian yang salah. Perbaiki lalu simpan.
3. Bila berkas sudah lengkap, klik **Tandai Lengkap**. Status berubah menjadi
   **Lengkap**.
4. Staf yang memeriksa klik **Verifikasi**. Status berubah menjadi
   **Terverifikasi**.
5. Setelah terverifikasi, surat dikunci: tidak bisa dihapus lagi. Surat siap
   masuk alur pengarsipan.

> Bisa juga melihat ringkasan jumlah surat per jenis dan status di menu
> **Rekap Laporan** (`/modul-a/laporan/rekap`).

## Tahap 4 — Cetak Surat

1. Dari halaman detail surat, klik **Cetak Surat**
   (`/modul-a/registrasi/data/[id]/cetak`).
2. Sistem menampilkan surat ukuran **A4** dengan kop Desa Cibodas.
3. Untuk SKTM, kalimat setelah tanggal surat pengantar berbunyi:
   "...dan sepanjang pengetahuan serta hasil penelitian dari kantor kami bahwa
   orang tersebut Betul benar keluarga Kurang Mampu."
4. Klik tombol cetak. Halaman cetak browser terbuka. Surat dicetak atau
   disimpan sebagai PDF.
5. Serahkan surat tercetak ke warga.

> Halaman cetak hanya membaca data yang sudah tersimpan. Cetak tidak membuat
> file baru di database.

## Tahap 5 — Pindah ke Modul B (Pengarsipan)

1. Kembali ke **Pilih Modul**, lalu pilih **Modul B**.
2. Buka **Antrean Arsip** (`/modul-b/arsipkan`). Surat yang baru
   terverifikasi dan belum ditempatkan muncul di sini.
3. Klik surat tersebut, lalu pilih **map/sekat** tujuan.
   - Satu tahun punya 24 sekat: 12 Surat Masuk dan 12 Surat Keluar.
   - Bila sekat belum ada, buat dulu di menu **Map & Sekat**
     (`/modul-b/lokasi`).
4. Klik **Arsipkan**. Surat masuk ke sekat, hilang dari antrean, dan tercatat
   di log aktivitas.
5. Bila perlu, unggah **berkas digital** surat (hasil scan PDF/foto) ke
   dokumen. Berkas disimpan di penyimpanan privat.
6. Cetak **label sekat** berisi barcode Code 128 lewat menu Map & Sekat, lalu
   tempel di sekat fisik.

## Tahap 6 — Cari, Lihat, dan Pindah Lokasi

1. Buka menu **Daftar Arsip** (`/modul-b/arsip`). Saring menurut jenis,
   tahun, bulan, atau status.
2. Buka menu **Scan / Cari** (`/modul-b/scan`). Pindai barcode pada label
   sekat dengan scanner atau kamera. Sistem membuka halaman sekat
   (`/modul-b/s/[kode]`) berisi daftar surat di sekat itu.
3. Buka **Detail Surat** (`/modul-b/arsip/[id]`) untuk melihat lokasi, berkas
   digital, dan riwayat.
4. Dari detail surat, staf bisa:
   - **Pindah lokasi** ke sekat lain.
   - **Pinjam** surat lalu catat **kembali**.
   - **Tandai hilang** bila surat tidak ditemukan.

## Tahap 7 — Backup dan Kelola Akun (Khusus Admin)

1. Buka **Backup per Tahun** (`/modul-b/backup`).
   - Lihat rekap surat, berkas, dan ukuran per tahun.
   - **Unduh ZIP** berisi Excel (Ringkasan, Daftar Surat, Daftar Berkas,
     Riwayat Aktivitas) dan berkas asli surat.
   - Hapus berkas tahun lama untuk mengosongkan penyimpanan.
2. Buka **Kelola Akun** (`/modul-b/kelola-akun`) untuk tambah staf, ubah
   peran, ubah nama, atau reset kata sandi.
3. Setiap staf bisa ganti nama dan kata sandi sendiri lewat menu **Akun**
   di Modul A atau Modul B.

## Tahap 8 — Selesai

1. Surat sudah tercetak dan diserahkan ke warga.
2. Surat sudah terverifikasi, tersimpan di sekat fisik dan di sistem.
3. Barcode sekat memudahkan pencarian surat di rak.
4. Rekap dan backup tersedia untuk laporan dan pengamanan data.

---

## Ringkasan Alur Singkat

Login -> Pilih Modul A -> (siapkan data penduduk) -> Registrasi Baru ->
Simpan (Belum Lengkap) -> Tandai Lengkap -> Verifikasi -> Cetak Surat ->
Pindah ke Modul B -> Antrean Arsip -> Pilih Sekat -> Arsipkan -> (unggah
berkas digital) -> Cetak label barcode -> Cari/Scan -> Pinjam/Pindah/Hilang ->
Backup per tahun (admin).

## Status Surat

`Belum Lengkap` -> `Lengkap` -> `Terverifikasi` -> Diarsipkan di sekat.

Surat hanya bisa masuk antrean arsip setelah berstatus **Terverifikasi**.
