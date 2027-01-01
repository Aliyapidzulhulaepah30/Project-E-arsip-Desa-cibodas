import { createClient } from '@/utils/supabase/server'

/**
 * Catat satu penghapusan data ke tabel log_hapus lewat fungsi database
 * `catat_hapus`. Pelaku (nama & email) diambil dari sesi login di database,
 * jadi tidak bisa dipalsukan dari aplikasi.
 */
export async function catatLogHapus({
  jenisData,
  dataId,
  judul,
  rincian,
  alasan,
  dataLengkap,
}: {
  jenisData: 'surat' | 'penduduk' | 'berkas' | 'backup'
  dataId: string | null
  judul: string
  rincian?: Record<string, unknown>
  alasan: string
  dataLengkap?: Record<string, unknown>
}): Promise<{ ok: boolean; galat?: string }> {
  const supabase = await createClient()
  const { error } = await supabase.rpc('catat_hapus', {
    p_jenis_data: jenisData,
    p_data_id: dataId,
    p_judul: judul,
    p_rincian: rincian ?? {},
    p_alasan: alasan,
    p_data_lengkap: dataLengkap ?? {},
  })

  if (error) {
    console.error('Gagal mencatat log hapus:', error.message)
    return { ok: false, galat: error.message }
  }
  return { ok: true }
}

/** Pesan tambahan bila log gagal ditulis (mis. schema.sql belum dijalankan ulang). */
/** Hapus catatan hapus dari log setelah datanya dipulihkan (agar log tidak menumpuk). */
export async function catatPulih(logId: string): Promise<{ ok: boolean; galat?: string }> {
  const supabase = await createClient()
  const { error } = await supabase.rpc('catat_pulih', { p_log_id: logId })
  if (error) {
    console.error('Gagal menghapus log yang dipulihkan:', error.message)
    return { ok: false, galat: error.message }
  }
  return { ok: true }
}

export function pesanLogHapusGagal(galat?: string): string {
  return `Data sudah dihapus, tetapi riwayat penghapusan gagal dicatat${
    galat ? ` (${galat})` : ''
  }. Jalankan ulang supabase/schema.sql di Supabase agar log hapus aktif.`
}
