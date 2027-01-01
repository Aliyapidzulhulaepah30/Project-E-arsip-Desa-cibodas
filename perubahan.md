# Poin Perubahan Penting Proyek E-Arsip Desa Cibodas

Ringkasan perubahan paling penting dan krusial untuk laporan.
Disusun dari commit pertama sampai terakhir (25 November 2026 — 1 Januari 2027).

Repositori: <https://github.com/Aliyapidzulhulaepah30/Project-E-arsip-Desa-cibodas>

---

## 1. Pembangunan Dua Modul Utama

- **Modul A — Registrasi Surat**: formulir pendaftaran surat, daftar data,
  detail, edit, rekap laporan, master jenis surat, nomor surat otomatis, dan
  log aktivitas.
- **Modul B — Pengarsipan Surat**: antrean arsip, map & sekat (24 sekat per
  tahun), label barcode Code 128, daftar arsip, scan/cari, upload berkas
  digital, pinjam/kembali, dan tandai hilang.
- Aplikasi memakai Next.js, TypeScript, Tailwind CSS, dan Supabase.
- Sistem login/logout, pilih modul, dan proteksi halaman lewat middleware/proxy.

## 2. 14 Jenis Surat dan Tabel Detailnya

- Awalnya 12 jenis surat. Lalu ditambah 2 jenis baru: Surat Kelahiran dan
  Surat Kematian.
- Total menjadi 14 jenis surat dengan 14 tabel detail di database.
- Ditambah 5 kategori surat utama untuk cetak: Kematian, Domisili, Kelahiran,
  Tidak Mampu, dan Usaha.

## 3. Master Data Penduduk dan Pencarian Warga

- Halaman master penduduk: tambah, edit, hapus data warga.
- Impor data penduduk dari Excel (.xlsx) atau CSV dengan NIK sebagai kunci.
- Pencarian penduduk saat mengisi formulir surat, jadi data warga tidak perlu
  diketik ulang.

## 4. Cetak Surat Ukuran A4

- Halaman cetak surat untuk 5 kategori utama, dengan kop Desa Cibodas.
- Data diambil dari data registrasi yang sudah disimpan.
- Cetak SKTM menampilkan kalimat pernyataan setelah tanggal surat pengantar.
- Kolom Pernyataan ditambahkan di tabel `sk_ktm` dan di formulir. Bila kosong,
  cetak memakai teks bawaan "Betul benar keluarga Kurang Mampu".

## 5. Perbaikan Nomor Surat Otomatis

- Nomor surat tidak lagi mulai dari 001 tiap ganti tahun. Nomor lanjut dari
  nomor terakhir yang sudah dipakai.
- Sumber nomor terakhir: nomor otomatis, nomor lama yang ditulis manual, dan
  jumlah antrean surat.
- Pratinjau nomor di formulir memakai aturan yang sama dengan database.
- Nomor surat ganda di semua tahun dicegah lewat index unik.

## 6. Penanda Tangan dan Validasi Formulir

- Kolom penanda tangan surat: jabatan, nama, dan NIPD.
- Isian otomatis hari dan pukul, serta pilihan agama, status perkawinan,
  kewarganegaraan, dan penanda tangan.
- Validasi formulir registrasi, detail, edit, dan daftar surat diperbaiki.

## 7. Fitur Akun, Kelola Akun, dan Backup

- Profil akun: ganti nama dan kata sandi sendiri.
- Kelola akun khusus admin: tambah staf, ubah peran, ubah nama, reset kata
  sandi.
- Backup per tahun khusus admin: unduh ZIP berisi Excel rekap, daftar surat,
  daftar berkas, riwayat, dan berkas asli surat.
- Hapus berkas tahun lama untuk mengosongkan penyimpanan.
- Menu kelola akun dan backup hanya muncul untuk admin.

## 8. Perbaikan Error dan Penyamaan Tampilan

- Halaman Modul A yang gagal tampil sudah diperbaiki.
- `AppShell` yang rusak sudah diperbaiki.
- Tampilan header dan kartu Modul B disamakan dengan Modul A.
- Logo desa ditampilkan di sidebar.

---

## Catatan Penting

- Perubahan skema database ada di `supabase/schema.sql`. Setelah ada
  perubahan skema (tabel `penduduk`, `sk_domisili`, kolom `pernyataan`, fungsi
  nomor surat), file ini harus dijalankan ulang di Supabase SQL Editor.
- Semua riwayat perubahan lengkap ada di `CHANGELOG.md`.
