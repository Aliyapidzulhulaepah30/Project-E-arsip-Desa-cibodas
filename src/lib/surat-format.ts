// Helper format data untuk halaman cetak surat (5 kategori surat pelayanan).

const BULAN = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
]

const ANGKA_KECIL = [
  'Nol', 'Satu', 'Dua', 'Tiga', 'Empat', 'Lima', 'Enam', 'Tujuh', 'Delapan', 'Sembilan', 'Sepuluh',
  'Sebelas',
]

/** "2026-12-14" -> "14 Desember 2026". Kosong/tidak valid -> "-". */
export function tanggalIndo(nilai: unknown): string {
  if (nilai === null || nilai === undefined) return '-'
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(nilai))
  if (!m) return String(nilai) || '-'
  const bulan = BULAN[Number(m[2]) - 1]
  if (!bulan) return String(nilai)
  return `${Number(m[3])} ${bulan} ${m[1]}`
}

/** "2026-12-01" -> "01-12-2026". Kosong -> "-". */
export function tanggalPendek(nilai: unknown): string {
  if (nilai === null || nilai === undefined) return '-'
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(nilai))
  if (!m) return String(nilai) || '-'
  return `${m[3]}-${m[2]}-${m[1]}`
}

/** Tampilkan nilai teks; kosong -> "-". */
export function isi(nilai: unknown): string {
  if (nilai === null || nilai === undefined) return '-'
  const teks = String(nilai).trim()
  return teks === '' ? '-' : teks
}

// Pemisah awal keterangan wilayah setelah nama kampung.
const PEMISAH_KAMPUNG = /\s*,?\s*(?:rt|rw|desa|kelurahan|kecamatan|kec|kabupaten|kab)\.?\b/i

/**
 * Ambil nama kampung saja dari alamat lengkap.
 * "Kp. Cisarongge Rt. 03 Rw. 04 Desa Cibodas ..." -> "Kp. Cisarongge".
 * Alamat yang sudah hanya kampung dikembalikan apa adanya.
 */
export function kampungSaja(nilai: unknown): string {
  if (nilai === null || nilai === undefined) return ''
  const teks = String(nilai).replace(/\s+/g, ' ').trim()
  if (!teks) return ''
  const bagian = teks.split(PEMISAH_KAMPUNG)[0]?.replace(/[,\s]+$/, '').trim()
  return bagian || teks
}

const DESA_BAWAAN = 'Desa Cibodas'
const KECAMATAN_BAWAAN = 'Kecamatan Lembang'
const KABUPATEN_BAWAAN = 'Kabupaten Bandung Barat'

type BagianAlamat = {
  desa?: unknown
  kecamatan?: unknown
  kabupaten?: unknown
}

/**
 * Susun alamat lengkap: kampung, RT/RW, desa, kecamatan, kabupaten.
 * Bagian yang sudah tertulis di alamat tidak ditambahkan lagi.
 * Alamat kosong tanpa RT/RW -> "".
 */
export function alamatLengkap(
  alamat: unknown,
  rt?: unknown,
  rw?: unknown,
  bagian?: BagianAlamat
): string {
  const t = rt === null || rt === undefined ? '' : String(rt).trim()
  const w = rw === null || rw === undefined ? '' : String(rw).trim()
  let teks =
    alamat === null || alamat === undefined
      ? ''
      : String(alamat).replace(/\s+/g, ' ').trim().replace(/[,\s]+$/, '')
  if (!teks && !t && !w) return ''

  const tambah = (nilai: string) => {
    teks = teks ? `${teks} ${nilai}` : nilai
  }

  if (t && !/\brt\b\.?\s*\d/i.test(teks)) tambah(`RT ${t}`)
  if (w && !/\brw\b\.?\s*\d/i.test(teks)) tambah(`RW ${w}`)

  const desa = bagian?.desa ? String(bagian.desa).trim() : DESA_BAWAAN
  const kecamatan = bagian?.kecamatan ? String(bagian.kecamatan).trim() : KECAMATAN_BAWAAN
  const kabupaten = bagian?.kabupaten ? String(bagian.kabupaten).trim() : KABUPATEN_BAWAAN
  if (desa && !/\b(desa|kelurahan)\b/i.test(teks)) tambah(desa)
  if (kecamatan && !/\b(kecamatan|kec)\b\.?\s/i.test(`${teks} `)) tambah(kecamatan)
  if (kabupaten && !/\b(kabupaten|kab)\b\.?\s/i.test(`${teks} `)) tambah(kabupaten)

  return teks
}

/** "03", "04" -> "RT 03 / RW 04". Kosong keduanya -> "-". */
export function rtRw(rt: unknown, rw: unknown): string {
  const t = rt === null || rt === undefined ? '' : String(rt).trim()
  const w = rw === null || rw === undefined ? '' : String(rw).trim()
  if (!t && !w) return '-'
  return `RT ${t || '-'} / RW ${w || '-'}`
}

/** Angka kecil menjadi kata, mis. 1 -> "1 (Satu)". */
export function anakKe(nilai: unknown): string {
  if (nilai === null || nilai === undefined || String(nilai).trim() === '') return '-'
  const n = Number(nilai)
  if (!Number.isFinite(n)) return String(nilai)
  if (n >= 0 && n <= 11) return `${n} (${ANGKA_KECIL[n]})`
  return String(n)
}

/** "05:00" atau "05:00:00" -> "05.00 WIB". */
export function pukulWib(nilai: unknown): string {
  if (nilai === null || nilai === undefined) return '-'
  const teks = String(nilai).trim()
  if (!teks) return '-'
  const m = /^(\d{2}):(\d{2})/.exec(teks)
  if (!m) return teks
  return `${m[1]}.${m[2]} WIB`
}

export type PengikutPindah = {
  nama: string
  jenisKelamin: string
  umur: string
  status: string
  pendidikan: string
  nik: string
  ket: string
}

/**
 * Baca isian "Daftar Pengikut" per baris.
 * Format tiap baris: Nama | L/P | Umur | Status Perkawinan | Pendidikan | NIK | Ket
 */
export function parsePengikut(nilai: unknown): PengikutPindah[] {
  if (nilai === null || nilai === undefined) return []
  return String(nilai)
    .split(/\r?\n/)
    .map((baris) => baris.trim())
    .filter(Boolean)
    .map((baris) => {
      const b = baris.split(/[|;\t]/).map((x) => x.trim())
      return {
        nama: b[0] || '',
        jenisKelamin: b[1] || '',
        umur: b[2] || '',
        status: b[3] || '',
        pendidikan: b[4] || '',
        nik: b[5] || '',
        ket: b[6] || '',
      }
    })
}

export type AnggotaKeluarga = {
  nama: string
  nik: string
  hubungan: string
}

/**
 * Baca isian "Anggota Keluarga" per baris.
 * Format tiap baris: Nama | NIK | Hubungan dengan Kepala Keluarga
 */
export function parseAnggotaKeluarga(nilai: unknown): AnggotaKeluarga[] {
  if (nilai === null || nilai === undefined) return []
  return String(nilai)
    .split(/\r?\n/)
    .map((baris) => baris.trim())
    .filter(Boolean)
    .map((baris) => {
      const bagian = baris.split(/[|;\t]/).map((b) => b.trim())
      return {
        nama: bagian[0] || '-',
        nik: bagian[1] || '-',
        hubungan: bagian[2] || '-',
      }
    })
}
