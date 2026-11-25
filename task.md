# Task — Modul 2: Pengarsipan Surat

Daftar kerja berurutan untuk vibecoding. Rancangan: `design.md`. Kebutuhan: `prd.md`.
Centang `[x]` setelah selesai dan lolos "Selesai bila".

## Cara memakai di Freebuff

1. Letakkan `prd.md`, `design.md`, `task.md` di root repo (atau `docs/`).
2. Awali setiap sesi dengan prompt ini:

   > Baca `design.md`, `prd.md`, dan `task.md`. Ikuti bagian "Aturan untuk AI coding
   > agent" di `design.md`. Kerjakan **satu task saja**: `T-x.y`. Jangan menyentuh
   > Modul 1. Setelah selesai, jalankan `npm run lint`, tunjukkan file yang berubah,
   > lalu centang task di `task.md`.

3. Satu task = satu sesi = satu commit. Jangan minta beberapa fase sekaligus.
4. Sebelum menulis kode Next.js, agent wajib membaca `node_modules/next/dist/docs/`
   (lihat `AGENTS.md`; Next 16 berbeda dari kebiasaan lama).
5. Tugas bertanda **(manual)** dikerjakan sendiri oleh Anda di dashboard Supabase atau
   dengan perangkat fisik; agent tidak bisa melakukannya.

Perkiraan: ±35 task kecil. Fase 0–5 sudah cukup untuk demo ke pihak kelurahan
(buat sekat → cetak barcode → arsipkan → scan → lihat isi sekat).

---

## Fase 0 — Persiapan

- [ ] **T-0.1 (manual) Cek kondisi database Supabase.** Di SQL Editor jalankan:
  ```sql
  select to_regclass('public.locations')       as locations,
         to_regclass('public.document_files')  as document_files;
  select column_name, data_type from information_schema.columns
   where table_schema = 'public' and table_name = 'locations' order by ordinal_position;
  select count(*) from public.documents;
  select id, name, public from storage.buckets;
  ```
  Selesai bila: Anda tahu apakah `locations` sudah ada dan kolomnya apa. Jika sudah ada
  dengan kolom berbeda, kirim hasilnya ke agent agar `modul-b.sql` disesuaikan sebelum
  T-1.1.
- [ ] **T-0.2 (manual) Pastikan data uji ada.** Minimal 3–5 surat berstatus
  `terverifikasi` dari Modul 1 (registrasi lalu "tandai lengkap" lalu "verifikasi") dan
  satu akun admin di `profiles` (lihat catatan 12.5 di `schema.sql`).
- [ ] **T-0.3 Jalankan proyek lokal.** `npm install`, isi `.env.local`
  (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`), `npm run dev`, login,
  buka `/modul-a` dan `/modul-b`. Catat error yang muncul (terutama di `/modul-b`, lihat
  T-2.1). Selesai bila: `npm run build` jalan, atau daftar error build tercatat.
- [ ] **T-0.4 Pasang dependensi.** `npm i jsbarcode` (tambah `@zxing/browser` nanti di
  T-7.3). Selesai bila: `package.json` berubah, build tetap lolos. (Jika `@types` untuk
  jsbarcode tidak tersedia, buat `src/types/jsbarcode.d.ts` sederhana.)

## Fase 1 — Database dan tipe

- [ ] **T-1.1 Tulis `supabase/modul-b.sql`** persis mengikuti bagian 3 `design.md`
  (sesuaikan dengan hasil T-0.1). Selesai bila: file idempoten, tanpa `DROP`/`DELETE`.
- [ ] **T-1.2 (manual) Jalankan `modul-b.sql` di Supabase.** Jalankan dua kali. Selesai
  bila: tidak ada error di kedua run; bucket `arsip-dokumen` ada dan `public = false`;
  FK `documents_lokasi_id_fkey` ada.
- [x] **T-1.3 Tambah tipe** `JenisMap`, `Lokasi`, `DocumentFile` ke
  `src/types/database.ts` (bagian 3 `design.md`). Perbarui komentar header file.
- [x] **T-1.4 Perbarui `supabase/SCHEMA_NOTES.md`:** tambahkan `document_files`, tegaskan
  `locations` dibuat oleh `modul-b.sql`, tulis kontrak Modul 2 (kolom/tabel yang ditulis).
- [x] **T-1.5 Buat `src/lib/lokasi.ts`:** `NAMA_BULAN`, `buatKodeLokasi`,
  `parseKodeLokasi`, `labelLokasi(lokasi)` → "Map Surat Masuk · Maret 2026". Selesai
  bila: 24 kombinasi bolak-balik benar, dan `MSK-2026-13`, `ABC-2026-01`, `msk-2026-1`
  ditolak (tulis tes kecil, atau skrip `node` sekali jalan jika belum ada test runner).

## Fase 2 — Kerangka, navigasi, otorisasi

- [x] **T-2.1 Rapikan `AppShell`.** Ubah `src/components/layout/AppShell.tsx` agar
  menerima prop `navigation`, `accent` (`'blue' | 'emerald'`), `brandLabel`; nilai bawaan
  = tampilan Modul 1 sekarang. Hubungkan tombol Logout ke server action logout yang sudah
  ada (`@/app/modul-a/akun/actions`). Perbaiki ketidakcocokan impor di `modul-b/page.tsx`
  (named vs default export, prop `moduleAccent`). Selesai bila: `/modul-a/*` tampil sama
  seperti sebelumnya; `npm run build` lolos.
- [x] **T-2.2 Buat `src/app/modul-b/layout.tsx`** (cek `getUser()` → redirect `/login`,
  bungkus `AppShell` beraksen emerald dengan menu dari bagian 9 `design.md`). Hapus
  pengecekan login ganda di `modul-b/page.tsx`.
- [x] **T-2.3 Perluas `src/middleware.ts`** agar `/modul-b` juga butuh login. Selesai
  bila: membuka `/modul-b` dalam keadaan logout mengarah ke `/login`, dan Modul 1
  tidak berubah perilakunya.
- [x] **T-2.4 Halaman placeholder** untuk semua rute di bagian 5 `design.md` agar menu
  tidak 404 (judul + teks "segera hadir"). Selesai bila: setiap menu sidebar terbuka dan
  menu aktif tersorot hijau.

## Fase 3 — Master lokasi (map dan sekat)

- [x] **T-3.1 Server action `buatMapTahun(tahun)`** di `src/app/modul-b/lokasi/actions.ts`
  (aturan di bagian 6). Selesai bila: dipanggil 2× untuk 2026 → tabel tetap 24 baris,
  tahun di luar 2000–2100 ditolak, pengguna tanpa login ditolak.
- [x] **T-3.2 Halaman `/modul-b/lokasi`:** tabel sekat dengan filter tahun dan jenis map,
  kolom: Kode, Map, Bulan, Lemari, Jumlah surat, Aksi. Tombol "Buat map tahun…" (dialog
  pilih tahun). Jumlah surat dari `documents` dikelompokkan per `lokasi_id`. Selesai bila:
  data nyata tampil, keadaan kosong menawarkan "Buat map tahun ini".
- [x] **T-3.3 Ubah lokasi:** form kecil untuk `lemari`, `catatan`, `is_active`
  (`ubahLokasi`). Kode, jenis, tahun, bulan **tidak** boleh diubah. Selesai bila: lemari
  tersimpan; sekat nonaktif tidak muncul di pemilih lokasi.
- [x] **T-3.4 Halaman `/modul-b/lokasi/[id]` (versi awal):** info sekat + daftar surat
  di dalamnya (no. register, jenis, pemohon, tanggal, status). Pakai pola query
  `detailEmbedSelect()` + `ambilPemohon()` dari `sk-types.ts`. Selesai bila: sekat tanpa
  surat menampilkan keadaan kosong, sekat berisi menampilkan baris yang benar.

## Fase 4 — Barcode dan label

- [x] **T-4.1 Komponen `BarcodeSvg`** (`jsbarcode`, format CODE128, render ke elemen
  `<svg>` di `useEffect`, prop `value`, `height`, `showText`). Selesai bila: tampil di
  halaman detail sekat; lebar tidak terdistorsi saat diperbesar.
- [x] **T-4.2 Tampilkan barcode di detail sekat** (`/modul-b/lokasi/[id]`) dengan kode
  teks di bawahnya dan tombol "Cetak label sekat ini".
- [x] **T-4.3 Halaman `/modul-b/lokasi/cetak`:** pilih tahun, jenis map (masuk/keluar/
  keduanya), tata letak (3×8 bawaan). Render `LabelSheet` sesuai bagian 9 `design.md`.
  Panel kontrol memakai `print:hidden`; gunakan `@media print` dan
  `break-inside-avoid`. Selesai bila: cetak ke PDF menghasilkan label rapi, tidak
  terpotong antar halaman, 24 label untuk satu jenis + tahun = 12.
- [x] **T-4.4 (manual) Uji baca barcode.** Cetak satu lembar uji di kertas label/biasa,
  scan dengan scanner USB di Notepad dan dengan kamera HP. Selesai bila: teks yang
  terbaca persis `MSK-2026-03` (huruf besar, tanda hubung). Jika gagal, catat model
  scanner dan ukuran label, lalu perbesar barcode / zona tenang.

## Fase 5 — Pengarsipan

- [x] **T-5.1 `src/lib/arsip-queries.ts`:** string `select` untuk `documents` +
  `document_types` + `locations` + embed detail, dan fungsi pemetaan baris
  (`nama_pemohon`, `nik_pemohon`). Dipakai ulang oleh antrean, daftar, scan.
- [x] **T-5.2 Halaman antrean `/modul-b/arsipkan`:** surat dengan
  `registration_status = 'terverifikasi'` dan `lokasi_id is null`, urut tanggal. Kolom:
  No. Register, Jenis, Pemohon, Tanggal, tombol "Arsipkan". Pencarian cepat di atas tabel.
- [x] **T-5.3 Komponen `LokasiPicker`:** jenis map (segmented Masuk/Keluar), tahun
  (hanya tahun yang punya sekat aktif), bulan. Prop `defaultTanggal` mengisi default
  tahun-bulan. Menampilkan pratinjau kode + jumlah surat. Bila sekat belum ada: pesan +
  tautan ke Lokasi.
- [x] **T-5.4 Server action `arsipkanDokumen`** (aturan di bagian 6): validasi status,
  lokasi aktif, klausa `lokasi_id is null`, log `arsip`, `revalidatePath`. Selesai bila:
  dipanggil langsung untuk surat `belum_lengkap` → ditolak; dipanggil dua kali →
  yang kedua ditolak; log bertambah tepat satu.
- [x] **T-5.5 Halaman `/modul-b/arsipkan/[id]`:** ringkasan surat (baca saja) + picker +
  tombol simpan. Setelah sukses kembali ke antrean dengan pesan "Surat … diarsipkan ke
  Map … Maret 2026 (kode …)". Selesai bila: surat hilang dari antrean dan muncul di detail
  sekat yang benar.
- [x] **T-5.6 Pindah lokasi:** action `pindahLokasi` + dialog di detail arsip (T-8.1) dengan
  alasan wajib; log `pindah` memuat kode lama → baru. Tolak bila status `dipinjam`/`hilang`.

## Fase 6 — Upload berkas digital

- [x] **T-6.1 Komponen `UploadBerkas`:** pilih file / drag-drop, validasi tipe (PDF, JPG,
  PNG) dan ukuran ≤ 10 MB di klien, unggah langsung ke bucket `arsip-dokumen` dengan
  klien browser (alur bagian 7 `design.md`), progress/status per file, pesan galat jelas.
- [x] **T-6.2 Action `catatBerkas`:** cek `path` diawali `${tahun}/${documentId}/`,
  insert `document_files`, isi `documents.file_url` bila ini berkas pertama
  (`is_primary = true`), log `ubah`. Bila insert gagal, hapus objek storage yang tadi
  diunggah. Selesai bila: berkas muncul di daftar, tidak ada objek yatim saat dipaksa gagal.
- [x] **T-6.3 Pasang `UploadBerkas` di form arsipkan** (opsional saat arsipkan) dan di
  detail arsip (tambah berkas kapan saja).
- [x] **T-6.4 Tampilkan berkas:** daftar file (nama, ukuran, tanggal, penunggah), tombol
  Lihat (signed URL 10 menit, PDF di `<iframe>`/tab baru, gambar di `<img>`) dan Unduh.
  Selesai bila: tautan yang disalin dan dibuka setelah kedaluwarsa gagal diakses.
- [x] **T-6.5 Hapus berkas (admin):** `hapusBerkas` menghapus objek storage + baris,
  menggeser berkas utama bila yang utama dihapus. Staf biasa tidak melihat tombolnya dan
  server menolak.
- [x] **T-6.6 (manual) Uji batas:** PDF 5 MB berhasil; file 15 MB dan `.exe` ditolak
  (klien dan bucket); coba tanpa login.

## Fase 7 — Scan dan pencarian

- [x] **T-7.1 Halaman `/modul-b/scan` (scanner USB + ketik manual):** input fokus
  otomatis, submit dengan Enter, logika alur bagian 8 `design.md` (kode sekat → halaman
  sekat; nomor register → detail; selain itu → pencarian). Tetap fokus setelah proses.
- [x] **T-7.2 Rute `/modul-b/s/[kode]`:** cari `locations.kode`, redirect ke
  `/modul-b/lokasi/[id]`; kode tidak ada → halaman pesan ramah (bukan 500).
- [x] **T-7.3 Scan kamera:** `npm i @zxing/browser`, komponen `BarcodeScanner` dimuat
  dengan `next/dynamic` (`ssr: false`), hentikan stream kamera saat unmount, tangani izin
  ditolak/tanpa kamera. Selesai bila: HP (HTTPS) membaca label dan membuka sekat yang benar.
- [x] **T-7.4 Pencarian teks:** pada no. register, nomor surat, nama, NIK. Karena nama dan
  NIK ada di 12 tabel detail, ambil via `detailEmbedSelect()` lalu saring di klien seperti
  `registrasi/data/page.tsx`; jika data lebih dari ~2.000 baris, catat sebagai tugas
  optimasi (view/RPC). Selesai bila: surat dari ke-12 jenis dapat ditemukan lewat nama
  atau NIK.

## Fase 8 — Detail dan daftar arsip

- [x] **T-8.1 Halaman `/modul-b/arsip/[id]`:** kartu data registrasi (baca saja), kartu
  lokasi (peta teks: Map · Bulan · Tahun · Lemari + tautan ke sekat), kartu berkas,
  kartu riwayat (`document_logs` urut terbaru, tampilkan email/nama pelaku bila bisa).
  Tombol aksi: Pindah, Pinjam/Kembali.
- [x] **T-8.2 Halaman `/modul-b/arsip`:** daftar surat yang `lokasi_id`-nya terisi, filter
  jenis surat, jenis map, tahun, bulan, status arsip; pencarian teks; ikon klip bila ada
  berkas. Komponen `StatusArsipBadge`.
- [x] **T-8.3 Pinjam / kembali / hilang:** `pinjam` (nama peminjam wajib), `kembali`,
  `tandaiHilang` (catatan wajib) sesuai bagian 6. Selesai bila: transisi tidak sah ditolak
  server dan setiap transisi tercatat di log.
- [x] **T-8.4 Bersihkan berkas saat dokumen dihapus dari Modul 1.** `hapusDokumen` di
  `modul-a/registrasi/actions.ts` tidak tahu soal storage. Tambahkan langkah kecil
  sebelum hapus: ambil `document_files.storage_path` dokumen itu lalu
  `storage.remove(...)`. Ini satu-satunya perubahan di Modul 1; buat sebagai commit
  terpisah dan beri tahu pemilik Modul 1. Selesai bila: setelah hapus tidak ada objek
  yatim di bucket.

## Fase 9 — Dashboard

- [x] **T-9.1 Dashboard `/modul-b`:** kartu statistik (Belum diarsipkan = terverifikasi
  tanpa lokasi; Sudah diarsipkan; Dipinjam; Sekat berisi dari total), tombol besar
  "Scan barcode", tabel 5 aktivitas terbaru dari `document_logs` (action arsip/pindah/
  pinjam/kembali). Gaya mengikuti `modul-a/page.tsx`.
- [x] **T-9.2 Badge jumlah antrean** di menu "Antrean Arsip" pada sidebar.
- [x] **T-9.3 Perbarui kartu Modul B di `/pilih-modul`** (sekarang berisi deskripsi
  "pendataan penduduk, verifikasi berkas…" yang tidak sesuai) menjadi deskripsi
  pengarsipan, scan barcode, dan penyimpanan berkas.

## Fase 10 — Pengerasan, uji, rilis

- [ ] **T-10.1 Uji keamanan:** akses `/modul-b/*` tanpa login; coba `select` ke
  `locations`/`document_files` dengan anon key (harus ditolak); coba hapus sebagai staf
  (harus gagal) dan sebagai admin (berhasil); bucket tidak bisa dibuka lewat URL publik.
- [ ] **T-10.2 Uji aturan bisnis** sesuai kriteria penerimaan 1–9 di `prd.md`. Catat hasil
  di bawah tabel ini.
- [ ] **T-10.3 Uji regresi Modul 1:** registrasi baru, edit, tandai lengkap, verifikasi,
  hapus tetap berjalan.
- [ ] **T-10.4 Kualitas kode:** `npm run lint` dan `npm run build` bersih; tidak ada
  `console.log` data pribadi; semua teks Bahasa Indonesia.
- [ ] **T-10.5 Tampilan:** cek lebar 375 px (HP), 768 px, dan desktop untuk scan, detail
  arsip, dan cetak label.
- [ ] **T-10.6 (manual) Uji lapangan dengan kelurahan:** cetak label asli, tempel di
  sekat, arsipkan 10 surat nyata, cari kembali dengan scanner yang akan dipakai. Kumpulkan
  jawaban untuk pertanyaan terbuka di `prd.md` bagian 10 (arah surat, satu map per tahun,
  ukuran label).
- [x] **T-10.7 Dokumentasi:** tulis README singkat Modul 2 (cara membuat sekat tahunan,
  cetak label, mengarsipkan, mencari) dan perbarui `SCHEMA_NOTES.md`.
- [ ] **T-10.8 (manual) Deploy:** pastikan variabel lingkungan Supabase di hosting,
  `modul-b.sql` sudah dijalankan di project produksi, dan situs berjalan di HTTPS (wajib
  untuk kamera).

## Backlog (setelah v1)

- [ ] Barcode/QR per surat memakai `documents.qr_code` (isi `nomor_register`) + cetak label surat.
- [ ] Aturan default arah surat per jenis surat (masuk/keluar) bila kelurahan menyepakatinya.
- [ ] Tabel `peminjaman` terpisah (peminjam, tanggal pinjam, tenggat, tanggal kembali).
- [ ] Ekspor daftar isi sekat ke PDF/Excel untuk inventarisasi.
- [ ] Pencarian server-side (view atau RPC) bila jumlah surat melewati beberapa ribu.
- [ ] Pembaruan massal: pindahkan beberapa surat sekaligus.

## Catatan hasil uji (isi saat T-10.2)

| Kriteria PRD | Lolos? | Catatan |
|---|---|---|
| 1. 24 sekat, tanpa duplikat | | |
| 2. Scan label membuka sekat benar | | |
| 3. Alur antrean → arsip → log | | |
| 4. Surat belum terverifikasi ditolak | | |
| 5. Batas ukuran/tipe berkas | | |
| 6. Signed URL kedaluwarsa | | |
| 7. Redirect ke login | | |
| 8. Cari nama/NIK lintas 12 jenis | | |
| 9. Modul 1 tidak terpengaruh | | |
