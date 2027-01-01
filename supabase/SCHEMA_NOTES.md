# Catatan Skema Database

Skema database project ini **bukan** dari file migrasi di repo (folder migrasi
lama sudah dihapus karena tidak sesuai kenyataan). Skema asli dibuat oleh tim
Modul B langsung di dashboard Supabase project **DesaCibodas**, dengan struktur:

- `documents` — tabel induk, dipakai bersama Modul A & Modul B
  - Kolom milik Modul A: `nomor`, `nomor_register`, `tanggal`, `registration_status`
  - Kolom milik Modul B: `status`, `lokasi_id`, `file_url`, `qr_code`
- `document_types` — master data jenis surat (14 baris)
- `locations` — lokasi fisik arsip (lemari/map/bulan), milik Modul B.
  **Tabel ini TIDAK dibuat oleh `schema.sql`.** Tabelnya, indeksnya, RLS-nya,
  trigger `updated_at`-nya, dan FK `documents.lokasi_id` dibuat oleh
  **`supabase/modul-b.sql`** yang dijalankan setelah `schema.sql`. Catatan:
  file `supabase/modul-b.sql` **belum ada di repo ini**; tabel dan policy-nya
  sudah terpasang di project Supabase, jadi perubahan skema Modul 2 harus
  disinkronkan lewat dashboard sampai file SQL itu ditambahkan. Satu baris =
  satu sekat bulan dengan kode unik (mis. `MSK-2026-03`, `KLR-2026-03`).
- `document_files` — metadata berkas digital surat, milik Modul B. Juga dibuat
  oleh `supabase/modul-b.sql` (file yang sama, belum ada di repo); yang disimpan
  di sini hanya rujukan ke objek di bucket privat `arsip-dokumen`
  (`storage_path`), bukan file-nya.
- `document_logs` — log aktivitas gabungan kedua modul
- `profiles` — role staf/admin
- 14 tabel detail per jenis surat, masing-masing terhubung ke `documents`
  lewat kolom `document_id`: `reg_keterangan`, `sk_serbaguna`, `sk_usaha`,
  `sk_ktm`, `sk_na_laki`, `sk_na_perempuan`, `sk_pindah_datang`,
  `sk_pindah_keluar`, `izin_keramaian`, `legalisir_umum`, `letter_c`,
  `reg_proposal`, `sk_kelahiran`, `sk_kematian`

**Modul A HANYA membaca/menulis:** `documents` (kolom registrasi saja, tidak
pernah menyentuh `status`/`lokasi_id`/`file_url`/`qr_code`), 14 tabel detail
di atas, dan `document_logs` (hanya action `tambah`/`ubah`).

## Kontrak Modul 2 (Pengarsipan)

Seluruh perubahan skema Modul 2 seharusnya ada di satu file:
**`supabase/modul-b.sql`** (idempoten, non-destruktif, dijalankan setelah
`schema.sql`). `schema.sql` sengaja tidak membuat `locations` maupun
`document_files` supaya kepemilikan tabelnya jelas.

### Status file SQL dan RLS

- `supabase/schema.sql` membuat `documents`, `document_types`, `profiles`,
  `document_logs`, dan 14 tabel detail. RLS: `anon` dicabut seluruh haknya,
  `authenticated` boleh baca/tambah/ubah, dan DELETE untuk semua akun yang
  login (admin dan staf). `schema.sql` juga menyesuaikan policy hapus
  `document_files` dan objek storage bucket `arsip-dokumen` bila tabelnya ada.
- `log_hapus` menyimpan salinan lengkap data yang dihapus di kolom
  `data_lengkap` (lewat RPC `catat_hapus`). Pemulihan data penduduk dan surat
  memakai salinan itu, lalu catatan log dihapus lewat RPC `catat_pulih` agar
  log tidak menumpuk. Kolom `dipulihkan_*` lama tetap ada untuk catatan yang
  sudah ditandai dipulihkan sebelumnya; halaman log tidak menampilkannya.
- `locations` dan `document_files` tidak dibuat oleh `schema.sql`. File
  `supabase/modul-b.sql` yang seharusnya membuat keduanya **belum tersedia di
  repo**; tabelnya sudah ada di project Supabase. Sampai file itu ditambahkan,
  policy kedua tabel harus diaudit langsung di dashboard Supabase
  (Database → Policies).
- Bucket `arsip-dokumen` bersifat privat. Anon tidak dapat melihat objek di
  dalamnya; akses berkas hanya lewat signed URL berumur 10 menit. Pengelolaan
  bucket (membuat/mengubah) hanya lewat dashboard atau service role di server.

Tabel yang dibaca/ditulis Modul 2:

- `documents` — **hanya** kolom milik Modul B: `status`, `lokasi_id`, `file_url`,
  `qr_code`, plus `updated_at`. Modul 2 tidak pernah menulis `nomor_register`,
  `nomor`, `tanggal`, `registration_status`, maupun `created_by`.
- `locations` — dibuat & dimiliki Modul 2: `kode`, `jenis_map`
  (`'masuk'` / `'keluar'`), `tahun`, `bulan`, `lemari`, `catatan`, `is_active`.
  `kode` unik dan `(jenis_map, tahun, bulan)` unik. `documents.lokasi_id`
  menunjuk ke sini lewat FK `documents_lokasi_id_fkey` (`on delete set null`).
- `document_files` — metadata berkas: `document_id`, `storage_path`, `file_name`,
  `mime_type`, `size_bytes`, `is_primary`, `uploaded_by`. `storage_path` unik dan
  maksimal satu baris `is_primary` per surat.
- `document_logs` — action yang ditulis Modul 2: `arsip`, `pindah`, `pinjam`,
  `kembali`, dan `ubah` (untuk tandai hilang). Ditulis lewat helper
  `catatAktivitas` di `src/lib/log-aktivitas.ts`.
- Storage: bucket **privat** `arsip-dokumen` (maks 10 MB; PDF/JPG/PNG). Akses
  hanya lewat signed URL berumur pendek, tidak pernah lewat URL publik.

`documents.file_url` diisi `storage_path` berkas utama (bukan URL). Tipe
TypeScript untuk tabel Modul 2 ada di `src/types/database.ts` (`JenisMap`,
`Lokasi`, `DocumentFile`).

Saat dokumen dihapus dari Modul A, `hapusDokumen` membaca
`document_files.storage_path` lebih dulu, lalu menghapus objek bucket setelah
baris `documents` berhasil dihapus. Bila penghapusan dokumen gagal, objek berkas
sengaja tidak dihapus agar metadata dan berkas tidak terpisah.

Struktur field per jenis surat (mana yang wajib, tipe input, opsi dropdown)
didefinisikan di kode: `src/lib/sk-types.ts`. Kalau ada perubahan skema di
Supabase (kolom baru/berubah), file itu yang perlu disesuaikan — untuk tabel
Modul 2, sesuaikan juga `supabase/modul-b.sql` dan `src/types/database.ts`.

⚠️ Asumsi yang dipakai kode: `document_types.code` sama persis dengan nama
tabel detail (mis. `code = 'sk_na_laki'`). Kalau ternyata beda, registrasi
akan gagal dengan pesan "jenis surat tidak ditemukan" — cek nilai `code`
sebenarnya lalu sesuaikan di `sk-types.ts`.
