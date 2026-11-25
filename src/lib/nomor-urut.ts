import type { SupabaseClient } from '@supabase/supabase-js'

/**
 * Nomor urut registrasi = posisi surat berdasarkan waktu dibuat (terlama = 1).
 * Dihitung setiap kali dimuat, jadi kalau ada surat di tengah dihapus,
 * surat di bawahnya otomatis naik mengisi nomor yang kosong.
 * Hanya mengambil kolom id + created_at (ringan), per 1000 baris.
 */
export async function ambilNomorUrut(supabase: SupabaseClient): Promise<Map<string, number>> {
  const peta = new Map<string, number>()
  const UKURAN = 1000
  let mulai = 0
  for (;;) {
    const { data, error } = await supabase
      .from('documents')
      .select('id')
      .order('created_at', { ascending: true })
      .order('id', { ascending: true })
      .range(mulai, mulai + UKURAN - 1)
    if (error || !data) break
    for (const row of data as { id: string }[]) peta.set(row.id, peta.size + 1)
    if (data.length < UKURAN) break
    mulai += UKURAN
  }
  return peta
}