# Catatan Skema Database

Skema database project ini **bukan** dari file migrasi di repo (folder migrasi
lama sudah dihapus karena tidak sesuai kenyataan). Skema asli dibuat oleh tim
Modul B langsung di dashboard Supabase project **DesaCibodas**, dengan struktur:

- `documents` — tabel induk, dipakai bersama Modul A & Modul B
  - Kolom milik Modul A: `nomor`, `nomor_register`, `tanggal`, `registration_status`
  - Kolom milik Modul B: `status`, `lokasi_id`, `file_url`, `qr_code`
- `document_types` — master data jenis surat (12 baris)
- `locations` — lokasi fisik arsip (lemari/map/bulan), milik Modul B
- `document_logs` — log aktivitas gabungan kedua modul
- `profiles` — role staf/admin
- 12 tabel detail per jenis surat, masing-masing terhubung ke `documents`
  lewat kolom `document_id`: `reg_keterangan`, `sk_serbaguna`, `sk_usaha`,
  `sk_ktm`, `sk_na_laki`, `sk_na_perempuan`, `sk_pindah_datang`,
  `sk_pindah_keluar`, `izin_keramaian`, `legalisir_umum`, `letter_c`,
  `reg_proposal`

**Modul A HANYA membaca/menulis:** `documents` (kolom registrasi saja, tidak
pernah menyentuh `status`/`lokasi_id`/`file_url`/`qr_code`), 12 tabel detail
di atas, dan `document_logs` (hanya action `tambah`/`ubah`).

Struktur field per jenis surat (mana yang wajib, tipe input, opsi dropdown)
didefinisikan di kode: `src/lib/sk-types.ts`. Kalau ada perubahan skema di
Supabase (kolom baru/berubah), file itu yang perlu disesuaikan.

⚠️ Asumsi yang dipakai kode: `document_types.code` sama persis dengan nama
tabel detail (mis. `code = 'sk_na_laki'`). Kalau ternyata beda, registrasi
akan gagal dengan pesan "jenis surat tidak ditemukan" — cek nilai `code`
sebenarnya lalu sesuaikan di `sk-types.ts`.
