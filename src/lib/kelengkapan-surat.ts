import type { FieldConfig, SkTypeConfig } from '@/lib/sk-types'

export type StatusKelengkapan = 'belum_lengkap' | 'lengkap'

/**
 * Periksa kelengkapan isian formulir surat.
 * Status `lengkap` bila SEMUA kolom pada form sudah terisi;
 * bila ada satu kolom saja yang kosong, status menjadi `belum_lengkap`.
 * Kolom yang kosong dikembalikan di `kurang` agar bisa ditampilkan ke pengguna.
 */
export function periksaKelengkapan(
  config: SkTypeConfig | undefined,
  isian: Record<string, unknown>
): { status: StatusKelengkapan; kurang: FieldConfig[] } {
  const kurang = (config?.fields ?? []).filter((f) => {
    const nilai = isian?.[f.name]
    return nilai === null || nilai === undefined || String(nilai).trim() === ''
  })
  return {
    status: kurang.length === 0 ? 'lengkap' : 'belum_lengkap',
    kurang,
  }
}
