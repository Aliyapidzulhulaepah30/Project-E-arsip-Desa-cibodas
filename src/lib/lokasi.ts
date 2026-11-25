// Helper lokasi fisik Modul 2 (pengarsipan). Satu lokasi = satu sekat bulan
// dalam map surat masuk/keluar. Kode di sini yang dicetak sebagai barcode
// Code 128 dan dibaca kembali oleh halaman scan.
//
// Format kode: MSK-{tahun}-{bulan 2 digit} / KLR-{tahun}-{bulan 2 digit}.
// Hanya huruf kapital, angka, dan tanda hubung, supaya aman dari perbedaan
// layout keyboard pada scanner USB.

import type { JenisMap, Lokasi } from '@/types/database'

export const NAMA_BULAN = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
]

const PREFIX = { masuk: 'MSK', keluar: 'KLR' } as const

const LABEL_JENIS: Record<JenisMap, string> = {
  masuk: 'Surat Masuk',
  keluar: 'Surat Keluar',
}

/** Buat kode sekat, mis. `buatKodeLokasi('masuk', 2026, 3)` -> `MSK-2026-03`. */
export function buatKodeLokasi(jenis: JenisMap, tahun: number, bulan: number): string {
  return `${PREFIX[jenis]}-${tahun}-${String(bulan).padStart(2, '0')}`
}

/**
 * Urai teks barcode menjadi jenis/tahun/bulan. Scanner kadang mengirim huruf
 * kecil atau spasi di ujung, jadi selalu di-trim dan di-uppercase dulu.
 * Mengembalikan `null` bila bukan kode sekat yang sah.
 */
export function parseKodeLokasi(
  teks: string
): { jenis: JenisMap; tahun: number; bulan: number } | null {
  const m = /^(MSK|KLR)-(\d{4})-(0[1-9]|1[0-2])$/.exec(teks.trim().toUpperCase())
  if (!m) return null

  return {
    jenis: m[1] === 'MSK' ? 'masuk' : 'keluar',
    tahun: Number(m[2]),
    bulan: Number(m[3]),
  }
}

export type BarisSekatTahun = {
  kode: string
  jenis_map: JenisMap
  tahun: number
  bulan: number
}

/**
 * 24 baris sekat untuk satu tahun: 12 surat masuk + 12 surat keluar,
 * urut jenis lalu bulan. Dipakai `buatMapTahun` sebelum di-upsert.
 */
export function buatBarisSekatTahun(tahun: number): BarisSekatTahun[] {
  return (['masuk', 'keluar'] as const).flatMap((jenis) =>
    Array.from({ length: 12 }, (_, index) => {
      const bulan = index + 1
      return {
        kode: buatKodeLokasi(jenis, tahun, bulan),
        jenis_map: jenis,
        tahun,
        bulan,
      }
    })
  )
}

/** Label manusiawi untuk satu sekat, mis. "Map Surat Masuk · Maret 2026". */
export function labelLokasi(lokasi: Pick<Lokasi, 'jenis_map' | 'tahun' | 'bulan'>): string {
  const bulan = NAMA_BULAN[lokasi.bulan - 1] ?? `Bulan ${lokasi.bulan}`
  return `Map ${LABEL_JENIS[lokasi.jenis_map]} · ${bulan} ${lokasi.tahun}`
}
