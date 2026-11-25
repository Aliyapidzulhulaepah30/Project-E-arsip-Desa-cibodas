# Design — Modul 2: Pengarsipan Surat

Rancangan teknis dan UI untuk `/modul-b`. Kebutuhan ada di `prd.md`, urutan kerja di `task.md`.
Dokumen ini disusun dari kode yang ada di repo (Modul 1), jadi nama tabel, kolom, dan pola
kodenya mengikuti yang sudah dipakai.

## 0. Aturan untuk AI coding agent (baca dulu)

1. **Next.js di repo ini versi 16.3.5.** `AGENTS.md` memperingatkan bahwa API dan konvensinya
   bisa berbeda dari data latihan. Sebelum menulis kode Next, baca panduan terkait di
   `node_modules/next/dist/docs/` (mis. soal `params`, `searchParams`, server actions, route
   handler). Jangan menebak dari kebiasaan Next versi lama.
2. **Jangan ubah perilaku Modul 1** (`src/app/modul-a/**`, `registrasi/actions.ts`,
   `sk-types.ts`). Boleh *import* dari sana (`detailEmbedSelect`, `ambilPemohon`,
   `registrationStatusLabel`), jangan mengubah isinya kecuali tugas menyebutkan.
3. **Hanya tulis kolom milik Modul B di `documents`:** `status`, `lokasi_id`, `file_url`,
   `qr_code`, plus `updated_at`. Jangan sentuh `nomor_register`, `nomor`, `tanggal`,
   `registration_status`, `created_by`.
4. **`document_logs`** hanya diisi dengan action `arsip`, `pindah`, `pinjam`, `kembali`
   (dan `ubah` untuk tandai hilang). Pakai helper `catatAktivitas` di
   `src/lib/log-aktivitas.ts`.
5. Semua teks antarmuka Bahasa Indonesia. Semua perubahan skema lewat satu file SQL
   idempoten (`supabase/modul-b.sql`) dan harus disinkronkan ke `src/types/database.ts`.
6. Jangan pernah memakai service role key di sisi klien.

## 1. Stack yang sudah ada (jangan diganti)

| Hal | Yang dipakai |
|---|---|
| Framework | Next.js 16.3.5 (App Router), React 19.2, TypeScript |
| Styling | Tailwind CSS v4 (token di `src/app/globals.css` lewat `@theme`) |
| Ikon | `lucide-react` |
| Backend | Supabase (Postgres + Auth + RLS), `@supabase/ssr` |
| Klien Supabase | `src/utils/supabase/client.ts` (browser), `server.ts` (server) |
| Pola data | Daftar: client component + `createClient()` di `useEffect`. Tulis: server action (`'use server'`) + `redirect` + `revalidatePath` |
| Auth | `middleware.ts` + cek `getUser()` di layout |

Dependensi baru yang dibutuhkan (cek versi terbaru saat `npm install`):

| Paket | Fungsi |
|---|---|
| `jsbarcode` | Menggambar barcode Code 128 sebagai SVG di browser |
| `@zxing/browser` | Membaca barcode lewat kamera (fitur F-11, boleh ditunda) |

Scanner USB tidak butuh paket apa pun: ia mengetik teks lalu menekan Enter.

## 2. Struktur fisik → struktur data

```
Map Surat Masuk 2026                Map Surat Keluar 2026
├─ sekat Januari   [MSK-2026-01]    ├─ sekat Januari   [KLR-2026-01]
├─ sekat Februari  [MSK-2026-02]    ├─ sekat Februari  [KLR-2026-02]
│  ...                              │  ...
└─ sekat Desember  [MSK-2026-12]    └─ sekat Desember  [KLR-2026-12]
```

- 1 sekat = 1 baris `locations`. Tidak ada tabel `map` terpisah: map hanyalah gabungan
  `jenis_map + tahun`.
- Surat menunjuk sekat lewat `documents.lokasi_id` (kolom sudah ada, saat ini tanpa FK).
- Barcode pada sekat = teks `locations.kode`.
- Satu tahun = 24 sekat. 5 tahun = 120 label.

## 3. Perubahan database

Simpan sebagai `supabase/modul-b.sql`, jalankan di Supabase SQL Editor **setelah**
`schema.sql`. Gaya sama dengan `schema.sql`: idempoten, tanpa `DROP`/`DELETE`.

> Verifikasi dulu apakah tabel `locations` sudah ada di project Supabase (lihat `task.md`
> T-0.1). `SCHEMA_NOTES.md` menyebut tabelnya ada, tetapi `schema.sql` tidak membuatnya.
> Skrip di bawah memakai `create table if not exists` + `add column if not exists`, jadi
> aman di kedua kondisi. Bila tabel lama punya kolom berbeda, sesuaikan skrip sebelum Run.

```sql
-- =============================================================================
--  E-ARSIP — modul-b.sql  (Modul 2: Pengarsipan)
--  Idempoten & non-destruktif. Jalankan setelah schema.sql.
-- =============================================================================

-- 1. LOCATIONS: satu baris = satu sekat bulan ---------------------------------
create table if not exists public.locations (
  id         uuid primary key default gen_random_uuid(),
  kode       text not null,                                   -- isi barcode, mis. MSK-2026-03
  jenis_map  text not null check (jenis_map in ('masuk', 'keluar')),
  tahun      smallint not null check (tahun between 2000 and 2100),
  bulan      smallint not null check (bulan between 1 and 12),
  lemari     text,                                            -- opsional: "Lemari A / Rak 2"
  catatan    text,
  is_active  boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Jika tabel sudah dibuat lebih dulu dengan bentuk lain, pastikan kolomnya ada.
alter table public.locations
  add column if not exists kode       text,
  add column if not exists jenis_map  text,
  add column if not exists tahun      smallint,
  add column if not exists bulan      smallint,
  add column if not exists lemari     text,
  add column if not exists catatan    text,
  add column if not exists is_active  boolean not null default true,
  add column if not exists created_at timestamptz not null default now(),
  add column if not exists updated_at timestamptz not null default now();

create unique index if not exists locations_kode_key
  on public.locations (kode);
create unique index if not exists locations_map_tahun_bulan_key
  on public.locations (jenis_map, tahun, bulan);

comment on table public.locations is
  'Milik Modul B. Satu baris = satu sekat bulan dalam map surat masuk/keluar.';

-- FK documents.lokasi_id -> locations.id (ditambah sekali saja)
do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'documents_lokasi_id_fkey'
  ) then
    alter table public.documents
      add constraint documents_lokasi_id_fkey
      foreign key (lokasi_id) references public.locations (id) on delete set null;
  end if;
end $$;

create index if not exists documents_lokasi_id_idx on public.documents (lokasi_id);
create index if not exists documents_status_idx    on public.documents (status);

-- 2. DOCUMENT_FILES: berkas digital (boleh lebih dari satu per surat) ----------
create table if not exists public.document_files (
  id           uuid primary key default gen_random_uuid(),
  document_id  uuid not null references public.documents (id) on delete cascade,
  storage_path text not null,
  file_name    text not null,
  mime_type    text,
  size_bytes   bigint,
  is_primary   boolean not null default false,
  uploaded_by  uuid references auth.users (id) on delete set null,
  created_at   timestamptz not null default now()
);

create unique index if not exists document_files_storage_path_key
  on public.document_files (storage_path);
create index if not exists document_files_document_id_idx
  on public.document_files (document_id);
-- Maksimal satu berkas utama per surat
create unique index if not exists document_files_one_primary_idx
  on public.document_files (document_id) where is_primary;

comment on table public.document_files is
  'Milik Modul B. Metadata berkas di bucket privat arsip-dokumen.';

-- 3. TRIGGER updated_at (fungsi set_updated_at sudah dibuat di schema.sql) -----
drop trigger if exists set_updated_at on public.locations;
create trigger set_updated_at before update on public.locations
  for each row execute function public.set_updated_at();

-- 4. RLS — pola sama dengan schema.sql ----------------------------------------
do $$
declare
  t text;
  v_tables text[] := array['locations', 'document_files'];
begin
  foreach t in array v_tables loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on table public.%I from anon', t);
    execute format('grant select, insert, update, delete on table public.%I to authenticated', t);

    execute format('drop policy if exists %I on public.%I', t || '_select_authenticated', t);
    execute format('create policy %I on public.%I for select to authenticated using (true)',
      t || '_select_authenticated', t);

    execute format('drop policy if exists %I on public.%I', t || '_insert_authenticated', t);
    execute format('create policy %I on public.%I for insert to authenticated with check (true)',
      t || '_insert_authenticated', t);

    execute format('drop policy if exists %I on public.%I', t || '_update_authenticated', t);
    execute format('create policy %I on public.%I for update to authenticated using (true) with check (true)',
      t || '_update_authenticated', t);

    execute format('drop policy if exists %I on public.%I', t || '_delete_admin', t);
    execute format('create policy %I on public.%I for delete to authenticated using (public.is_admin())',
      t || '_delete_admin', t);
  end loop;
end $$;

-- 5. STORAGE: bucket privat untuk berkas surat --------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'arsip-dokumen', 'arsip-dokumen', false,
  10485760,                                             -- 10 MB
  array['application/pdf', 'image/jpeg', 'image/png']
)
on conflict (id) do update
  set public = false,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists arsip_dokumen_select on storage.objects;
create policy arsip_dokumen_select on storage.objects
  for select to authenticated using (bucket_id = 'arsip-dokumen');

drop policy if exists arsip_dokumen_insert on storage.objects;
create policy arsip_dokumen_insert on storage.objects
  for insert to authenticated with check (bucket_id = 'arsip-dokumen');

drop policy if exists arsip_dokumen_delete_admin on storage.objects;
create policy arsip_dokumen_delete_admin on storage.objects
  for delete to authenticated
  using (bucket_id = 'arsip-dokumen' and public.is_admin());

-- 6. VERIFIKASI ---------------------------------------------------------------
--   select count(*) from public.locations;                       -- 0 sebelum generate
--   select conname from pg_constraint where conname = 'documents_lokasi_id_fkey';
--   select id, public from storage.buckets where id = 'arsip-dokumen';  -- public = false
```

### Tipe TypeScript yang ditambahkan ke `src/types/database.ts`

```ts
export type JenisMap = 'masuk' | 'keluar'

export type Lokasi = {
  id: string
  kode: string            // 'MSK-2026-03'
  jenis_map: JenisMap
  tahun: number
  bulan: number           // 1..12
  lemari: string | null
  catatan: string | null
  is_active: boolean
  created_at: string
  updated_at: string
}

export type DocumentFile = {
  id: string
  document_id: string
  storage_path: string
  file_name: string
  mime_type: string | null
  size_bytes: number | null
  is_primary: boolean
  uploaded_by: string | null
  created_at: string
}
```

## 4. Kode barcode

| Aspek | Keputusan |
|---|---|
| Simbologi | **Code 128** (1D). Dibaca hampir semua scanner USB murah dan kamera. |
| Isi | Teks `kode`, bukan URL |
| Format | `^(MSK\|KLR)-\d{4}-(0[1-9]\|1[0-2])$` |
| Karakter | Huruf kapital, angka, tanda hubung saja (aman dari beda layout keyboard) |
| Pembuat kode | Fungsi murni `buatKodeLokasi(jenis, tahun, bulan)` di `src/lib/lokasi.ts`; di-test sederhana |
| Penguraian | `parseKodeLokasi(teks)` mengembalikan `{jenis, tahun, bulan}` atau `null` |

```ts
// src/lib/lokasi.ts (rancangan)
export const NAMA_BULAN = ['Januari','Februari','Maret','April','Mei','Juni',
  'Juli','Agustus','September','Oktober','November','Desember']

const PREFIX = { masuk: 'MSK', keluar: 'KLR' } as const

export function buatKodeLokasi(jenis: 'masuk' | 'keluar', tahun: number, bulan: number) {
  return `${PREFIX[jenis]}-${tahun}-${String(bulan).padStart(2, '0')}`
}

export function parseKodeLokasi(teks: string) {
  const m = /^(MSK|KLR)-(\d{4})-(0[1-9]|1[0-2])$/.exec(teks.trim().toUpperCase())
  if (!m) return null
  return {
    jenis: m[1] === 'MSK' ? ('masuk' as const) : ('keluar' as const),
    tahun: Number(m[2]),
    bulan: Number(m[3]),
  }
}
```

Catatan: scanner kadang mengirim huruf kecil atau spasi di ujung; selalu `trim()` dan
`toUpperCase()` sebelum mencocokkan.

> Opsional fase berikutnya: barcode per surat di `documents.qr_code`, isinya
> `nomor_register`. Halaman scan sudah menangani kasus ini lewat aturan "cocok nomor
> register → buka detail surat".

## 5. Peta halaman dan rute

Mengikuti konvensi Modul 1 (`/modul-a/...`), semuanya di bawah `/modul-b`.

| Rute | Fungsi | Jenis komponen |
|---|---|---|
| `/modul-b` | Dashboard | client (seperti `modul-a/page.tsx`) |
| `/modul-b/scan` | Scan / cari cepat | client |
| `/modul-b/arsipkan` | Antrean surat terverifikasi belum diarsipkan | client |
| `/modul-b/arsipkan/[id]` | Form arsipkan satu surat (pilih sekat + unggah berkas) | server page + client form |
| `/modul-b/arsip` | Daftar surat yang sudah diarsipkan + filter | client |
| `/modul-b/arsip/[id]` | Detail arsip: data, lokasi, berkas, riwayat, aksi | server page |
| `/modul-b/lokasi` | Daftar sekat + tombol "Buat map tahun baru" | client |
| `/modul-b/lokasi/[id]` | Detail sekat: barcode + daftar surat di dalamnya | server page |
| `/modul-b/lokasi/cetak` | Lembar cetak label (`?tahun=2026&jenis=masuk`) | client, CSS print |
| `/modul-b/s/[kode]` | Pintasan: buka sekat langsung dari kode (redirect ke `/modul-b/lokasi/[id]`) | server page |

Semua halaman di `/modul-b/**` dilindungi:
- Tambah `'/modul-b'` ke pengecekan di `src/middleware.ts` (sekarang hanya `/modul-a`).
- Buat `src/app/modul-b/layout.tsx` yang memeriksa `getUser()` dan membungkus dengan shell,
  sama seperti `modul-a/layout.tsx`. Hapus pengecekan ganda di `modul-b/page.tsx` setelahnya.

### Struktur berkas yang akan dibuat

```
supabase/modul-b.sql
src/lib/lokasi.ts                      kode barcode, nama bulan, helper
src/lib/arsip-queries.ts               select string + pemetaan baris arsip (memakai detailEmbedSelect, ambilPemohon)
src/app/modul-b/layout.tsx
src/app/modul-b/page.tsx               dashboard (ganti placeholder)
src/app/modul-b/scan/page.tsx
src/app/modul-b/arsipkan/page.tsx
src/app/modul-b/arsipkan/[id]/page.tsx
src/app/modul-b/arsip/page.tsx
src/app/modul-b/arsip/[id]/page.tsx
src/app/modul-b/lokasi/page.tsx
src/app/modul-b/lokasi/[id]/page.tsx
src/app/modul-b/lokasi/cetak/page.tsx
src/app/modul-b/s/[kode]/page.tsx
src/app/modul-b/lokasi/actions.ts      buatMapTahun, ubahLokasi, nonaktifkan
src/app/modul-b/arsip/actions.ts       arsipkanDokumen, pindahLokasi, catatBerkas, hapusBerkas, pinjam, kembali, tandaiHilang
src/components/modul-b/BarcodeSvg.tsx
src/components/modul-b/BarcodeScanner.tsx   kamera (zxing), dimuat dinamis
src/components/modul-b/LokasiPicker.tsx     pilih jenis map + tahun + bulan
src/components/modul-b/UploadBerkas.tsx
src/components/modul-b/LabelSheet.tsx
src/components/modul-b/StatusArsipBadge.tsx
```

## 6. Aturan bisnis (ditegakkan di server action, bukan hanya UI)

**Arsipkan** — `arsipkanDokumen(documentId, lokasiId)`
1. Ambil dokumen; tolak bila `registration_status !== 'terverifikasi'`.
2. Tolak bila `lokasi_id` sudah terisi (gunakan `pindahLokasi` untuk itu).
3. Tolak bila lokasi tidak ada atau `is_active = false`.
4. `update documents set lokasi_id = :lokasi, updated_at = now() where id = :id and lokasi_id is null`
   (klausa `lokasi_id is null` mencegah dua staf mengarsipkan bersamaan).
5. `catatAktivitas({ aksi: 'arsip', deskripsi: '<email> mengarsipkan <nomor_register> ke <kode> (<Map> <Bulan> <Tahun>)' })`.

**Pindah** — `pindahLokasi(documentId, lokasiBaruId, alasan)`
- Alasan wajib. Log `pindah`: "dari KODE_LAMA ke KODE_BARU — alasan".

**Pinjam / kembali**
- `pinjam`: hanya bila `status = 'tersedia'` dan sudah punya lokasi; nama peminjam wajib;
  set `status = 'dipinjam'`; log `pinjam` memuat nama peminjam.
- `kembali`: hanya bila `status = 'dipinjam'`; set `tersedia`; log `kembali`.
- `tandaiHilang`: set `hilang`, log `ubah` dengan catatan.
- Surat `dipinjam`/`hilang` tidak boleh dipindah.

**Buat map tahun** — `buatMapTahun(tahun)`
- Bangun 24 baris di memori, `upsert(..., { onConflict: 'kode', ignoreDuplicates: true })`.
- Validasi tahun 2000–2100. Hasil: jumlah baris baru yang benar-benar dibuat.

**Berkas**
- Validasi di klien (ukuran, tipe) **dan** server (cek ulang saat mencatat metadata).
- `file_url` di `documents` diisi dengan `storage_path` berkas utama (bukan URL publik).
  Berkas pertama otomatis menjadi utama.

## 7. Alur unggah berkas

Jangan kirim file lewat server action: batas ukuran body server action dan hosting
serverless terlalu kecil untuk scan PDF. Unggah **langsung dari browser ke Supabase
Storage** dengan klien yang sudah login, lalu server action hanya mencatat metadata.

```
Browser (UploadBerkas)
  1. validasi: tipe ∈ {pdf,jpg,png}, ukuran ≤ 10 MB
  2. path = `${tahun}/${document_id}/${crypto.randomUUID()}-${namaAman}`
  3. supabase.storage.from('arsip-dokumen').upload(path, file, { contentType, upsert: false })
  4. panggil server action catatBerkas({ documentId, path, namaAsli, mime, ukuran })
        └─ server: cek path diawali `${tahun}/${documentId}/`,
           insert document_files, set documents.file_url bila belum ada,
           catatAktivitas('ubah', 'mengunggah berkas <nama>')
  5. gagal di langkah 4 → hapus objek yang barusan diunggah (hindari berkas yatim)

Melihat berkas
  server: supabase.storage.from('arsip-dokumen').createSignedUrl(path, 600)  // 10 menit
  → tampilkan di <iframe>/<img> atau tombol Unduh
```

`namaAman`: huruf/angka/titik/strip saja, spasi jadi `-`, maksimal 80 karakter. Nama asli
disimpan di `document_files.file_name` untuk ditampilkan.

## 8. Logika halaman Scan

Satu input teks besar, fokus otomatis saat halaman terbuka, tetap fokus setelah proses.
Scanner USB mengetik kode lalu Enter → form submit.

```
terima teks → bersihkan (trim, uppercase)
  ├─ parseKodeLokasi(teks) berhasil
  │     cari locations.kode = teks
  │       ada   → router.push(/modul-b/lokasi/[id])
  │       tidak → pesan "Sekat <kode> belum dibuat" + tautan ke Lokasi
  ├─ cocok persis documents.nomor_register
  │     → router.push(/modul-b/arsip/[id])
  └─ selain itu → pencarian teks (no. register / nomor surat / nama / NIK) → daftar hasil
```

- Tombol "Pakai kamera" memuat `BarcodeScanner` dengan `next/dynamic` (`ssr: false`).
  Kamera butuh HTTPS (localhost dikecualikan). Bila izin ditolak atau tidak ada kamera,
  tampilkan pesan dan biarkan input manual tetap bekerja.
- Beri bunyi/getar singkat dan kartu hasil saat berhasil; pesan merah saat gagal.

## 9. Desain antarmuka

### Identitas visual
Modul 2 memakai kerangka yang sama dengan Modul 1 supaya terasa satu aplikasi, dengan
**aksen hijau** (sudah ada token `modulB-*` di `globals.css`, dan kartu Modul B di
`pilih-modul` memakai emerald).

| Elemen | Nilai |
|---|---|
| Latar halaman | `bg-slate-50` |
| Sidebar | `bg-slate-900`, menu aktif `bg-emerald-600 text-white` (Modul 1: `bg-blue-600`) |
| Kartu | `bg-white border border-slate-200 rounded-xl shadow-sm` |
| Judul halaman | `text-2xl font-bold text-slate-900 tracking-tight` + ikon lucide beraksen `text-emerald-600` |
| Tombol utama | `bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-semibold px-4 py-2.5` |
| Teks tabel | `text-xs`, header `text-[11px] uppercase tracking-wider text-slate-500` |
| Kode/nomor | `font-mono font-bold` |
| Padding halaman | `p-8 space-y-6` |

Badge status arsip:

| Status | Warna |
|---|---|
| `tersedia` | emerald (`bg-emerald-50 text-emerald-700 border-emerald-200`) |
| `dipinjam` | amber |
| `hilang` | red |
| belum diarsipkan | slate |

### Navigasi sidebar Modul 2

```
UTAMA
  Dashboard                  /modul-b
  Scan / Cari                /modul-b/scan
PENGARSIPAN
  Antrean Arsip              /modul-b/arsipkan        (badge jumlah belum diarsipkan)
  Daftar Arsip               /modul-b/arsip
LOKASI & BARCODE
  Map & Sekat                /modul-b/lokasi
  Cetak Label                /modul-b/lokasi/cetak
PENGATURAN
  Profil Akun                /modul-a/akun            (halaman bersama, sudah ada)
```

> Kondisi kode saat ini yang perlu dibereskan di langkah shell (lihat `task.md` T-2.x):
> `src/components/layout/AppShell.tsx` diekspor sebagai **default** dan menu Modul 1-nya
> ditulis langsung di dalamnya, sedangkan `modul-b/page.tsx` mengimpornya sebagai **named
> export** dengan prop `moduleAccent="B"` yang tidak ada. Tombol logout di AppShell juga
> baru `alert('Berhasil Logout')`, padahal aksi logout sungguhan ada di
> `modul-a/akun/actions.ts`. Rancangan perbaikan: jadikan AppShell menerima prop
> `navigation`, `accent` ('blue' | 'emerald'), dan `brandLabel`, pertahankan tampilan
> Modul 1 sebagai nilai bawaan, lalu pakai di kedua layout.

### Sketsa halaman

**Dashboard `/modul-b`** — empat kartu statistik (Belum diarsipkan, Sudah diarsipkan,
Dipinjam, Sekat terisi / total), tombol besar "Scan barcode", tabel 5 aktivitas arsip
terbaru (dari `document_logs` dengan action arsip/pindah/pinjam/kembali).

**Scan `/modul-b/scan`**
```
┌──────────────────────────────────────────────┐
│  Scan / Cari Arsip                           │
│  ┌────────────────────────────────┐ [Cari]   │
│  │ ▌ Arahkan scanner ke barcode…  │ [Kamera] │
│  └────────────────────────────────┘          │
│  Bisa juga ketik: no. register, nama, NIK    │
│                                              │
│  [hasil: kartu sekat / daftar surat]         │
└──────────────────────────────────────────────┘
```

**Detail sekat `/modul-b/lokasi/[id]`**
```
Map Surat Masuk · Maret 2026            [Cetak label] [Ubah]
Kode  MSK-2026-03   Lemari A / Rak 2
┌ Barcode ────────┐  Jumlah surat: 14   Dipinjam: 1
│ ||||| |||| ||| │
│  MSK-2026-03    │
└─────────────────┘
Tabel surat: No. Register · Jenis · Pemohon · Tanggal · Status · Berkas(ikon) · Aksi
```

**Form arsipkan `/modul-b/arsipkan/[id]`** — kiri: ringkasan surat (baca saja: no.
register, jenis, pemohon, tanggal). Kanan: `LokasiPicker` (jenis map: dua tombol segmented
Masuk/Keluar; tahun: select; bulan: select, default dari tanggal surat). Di bawah picker
tampil pratinjau lokasi ("Map Surat Masuk · Maret 2026 · Kode MSK-2026-03 · 14 surat").
Lalu area unggah berkas (drag & drop + tombol pilih file, daftar file dengan progress).
Tombol "Simpan & arsipkan".

**Cetak label `/modul-b/lokasi/cetak`** — panel kontrol (tahun, jenis map, ukuran label)
yang disembunyikan saat cetak (`print:hidden`). Area cetak: grid label, tiap label berisi
judul kecil "Surat Masuk 2026", nama bulan besar, barcode, kode di bawahnya. Halaman
dipecah per A4 dengan `break-inside-avoid`.

```
┌──────────────────────┐
│ SURAT MASUK · 2026   │
│ MARET                │
│ ||||| |||| ||| ||||  │
│ MSK-2026-03          │
└──────────────────────┘
```

Ukuran label bawaan: 3 kolom × 8 baris per A4 (≈ 63 × 34 mm). Sediakan pilihan lain
(mis. 2 kolom lebih besar). Beri zona tenang (margin putih) ≥ 3 mm di kiri-kanan barcode
dan jangan mengecilkan barcode dengan CSS `transform`; atur lewat lebar SVG.

### Keadaan kosong, memuat, galat
- Memuat: spinner `RefreshCw animate-spin` seperti di Modul 1.
- Kosong: teks abu-abu di tengah tabel + tautan aksi berikutnya (mis. "Belum ada sekat.
  Buat map tahun 2026").
- Galat server action: pola Modul 1 (`redirect(...?message=...)`) atau `useActionState`
  bila dipakai dari client form; pesan Bahasa Indonesia yang bisa ditindaklanjuti.

## 10. Keamanan dan privasi

- RLS aktif di `locations` dan `document_files`; `anon` tidak punya hak apa pun.
- Bucket privat; tidak pernah menyimpan atau menampilkan URL publik. Signed URL 10 menit,
  dibuat server-side saat halaman dirender.
- Batasan MIME dan ukuran dipasang di level bucket **dan** divalidasi di aplikasi.
- Kunci nama berkas dengan UUID agar tidak bisa ditebak; jangan masukkan NIK/nama ke path.
- Hapus (berkas, sekat) hanya admin, dikuatkan oleh policy `is_admin()`.
- Halaman `/s/[kode]` dan scan hanya membaca data setelah login.
- Jangan log isi NIK ke console atau ke `document_logs.description`.

## 11. Pengujian

Minimal yang harus lolos sebelum dianggap selesai (rinci di `task.md` fase 10):

1. `buatKodeLokasi` / `parseKodeLokasi` bolak-balik untuk 24 kombinasi, dan menolak
   `MSK-2026-13`, `ABC-2026-01`, `msk-2026-1`.
2. `buatMapTahun(2026)` dua kali berturut-turut → total tetap 24.
3. Arsipkan surat `belum_lengkap` lewat pemanggilan langsung server action → ditolak.
4. Unggah `.exe` dan file 15 MB → ditolak; PDF 5 MB → berhasil.
5. Cetak label ke PDF, scan dari layar dengan scanner/HP → kode sama persis.
6. Buka `/modul-b/arsip` tanpa login → ke `/login`.
7. `npm run lint` dan `npm run build` bersih.
