// Helper isian otomatis untuk tanggal, hari, dan pukul (dipakai form SK Kelahiran)

const NAMA_HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu']

/** Nama hari dalam bahasa Indonesia dari tanggal format YYYY-MM-DD. Kosong bila tidak valid. */
export function namaHari(tanggal: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(tanggal)
  if (!m) return ''
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]))
  if (Number.isNaN(d.getTime())) return ''
  return NAMA_HARI[d.getDay()]
}

/** Jam sekarang format HH:mm (untuk isian pukul otomatis). */
export function jamSekarang(): string {
  const d = new Date()
  const jam = String(d.getHours()).padStart(2, '0')
  const menit = String(d.getMinutes()).padStart(2, '0')
  return `${jam}:${menit}`
}
