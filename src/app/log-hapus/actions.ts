'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/utils/supabase/server'
import { catatPulih } from '@/lib/log-hapus'
import { skTypes } from '@/lib/sk-types'

export type HasilPulih = { ok: boolean; pesan: string }

const TABEL_DETAIL_VALID = new Set(skTypes.map((t) => t.detailTable))

/**
 * Pulihkan data yang pernah dihapus dari salinan lengkap di log_hapus.
 * Semua akun yang sudah login boleh memulihkan.
 * - Data penduduk: disisipkan ulang apa adanya.
 * - Data surat: dokumen + rincian + log surat disisipkan ulang.
 * - Berkas digital / backup: berkas fisik sudah dihapus dari penyimpanan,
 *   jadi tidak bisa dipulihkan.
 */
export async function pulihkanData(logId: string): Promise<HasilPulih> {
  const id = String(logId ?? '').trim()
  if (!id) return { ok: false, pesan: 'ID catatan hapus tidak valid.' }

  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return { ok: false, pesan: 'Sesi berakhir. Silakan login kembali.' }

  const { data: log, error: galatLog } = await supabase
    .from('log_hapus')
    .select('id, jenis_data, judul, data_lengkap, dipulihkan_pada')
    .eq('id', id)
    .maybeSingle()

  if (galatLog) {
    console.error('Gagal membaca catatan hapus:', galatLog.message)
    return { ok: false, pesan: `Gagal membaca catatan hapus: ${galatLog.message}` }
  }
  if (!log) return { ok: false, pesan: 'Catatan hapus tidak ditemukan.' }
  if (log.dipulihkan_pada) {
    return { ok: false, pesan: 'Data pada catatan ini sudah dipulihkan sebelumnya.' }
  }

  const snap = (log.data_lengkap ?? {}) as Record<string, unknown>
  if (!snap || Object.keys(snap).length === 0) {
    return {
      ok: false,
      pesan:
        'Salinan lengkap data tidak tersedia pada catatan lama ini. Jalankan ulang supabase/schema.sql agar penghapusan berikutnya bisa dipulihkan.',
    }
  }

  let pesan = ''
  const jenis = String(log.jenis_data ?? '')

  if (jenis === 'penduduk') {
    const p = snap.penduduk as Record<string, unknown> | undefined
    if (!p || !p.id) {
      return { ok: false, pesan: 'Salinan data penduduk tidak lengkap, tidak bisa dipulihkan.' }
    }

    const { data: sudahAda } = await supabase
      .from('penduduk')
      .select('id')
      .eq('id', p.id)
      .maybeSingle()
    if (sudahAda) {
      return { ok: false, pesan: 'Data penduduk dengan ID yang sama sudah ada. Tidak perlu dipulihkan.' }
    }

    const { error } = await supabase.from('penduduk').insert(p)
    if (error) {
      console.error('Gagal memulihkan penduduk:', error.message)
      return { ok: false, pesan: `Gagal memulihkan data penduduk: ${error.message}` }
    }
    pesan = 'Data penduduk berhasil dipulihkan kembali.'
  } else if (jenis === 'surat') {
    const dok = snap.dokumen as Record<string, unknown> | undefined
    if (!dok || !dok.id) {
      return { ok: false, pesan: 'Salinan data surat tidak lengkap, tidak bisa dipulihkan.' }
    }

    const tabelDetail = typeof snap.detail_table === 'string' ? snap.detail_table : ''
    if (tabelDetail && !TABEL_DETAIL_VALID.has(tabelDetail)) {
      return { ok: false, pesan: 'Tabel rincian surat tidak dikenali.' }
    }
    const detail = (snap.detail ?? null) as Record<string, unknown> | null
    const logSurat = Array.isArray(snap.log_surat)
      ? (snap.log_surat as Record<string, unknown>[])
      : []
    const daftarBerkas = Array.isArray(snap.berkas) ? snap.berkas : []

    const { data: sudahAda } = await supabase
      .from('documents')
      .select('id')
      .eq('id', dok.id)
      .maybeSingle()
    if (sudahAda) {
      return { ok: false, pesan: 'Surat dengan ID yang sama sudah ada. Tidak perlu dipulihkan.' }
    }

    const { error: galatDok } = await supabase.from('documents').insert(dok)
    if (galatDok) {
      console.error('Gagal memulihkan surat:', galatDok.message)
      return { ok: false, pesan: `Gagal memulihkan data surat: ${galatDok.message}` }
    }

    if (tabelDetail && detail) {
      const { error: galatDetail } = await supabase.from(tabelDetail).insert(detail)
      if (galatDetail) {
        console.error('Gagal memulihkan rincian surat:', galatDetail.message)
        await supabase.from('documents').delete().eq('id', dok.id)
        return {
          ok: false,
          pesan: `Gagal memulihkan rincian surat: ${galatDetail.message}`,
        }
      }
    }

    if (logSurat.length > 0) {
      const { error: galatLogSurat } = await supabase.from('document_logs').insert(logSurat)
      if (galatLogSurat) {
        console.error('Gagal memulihkan riwayat surat:', galatLogSurat.message)
      }
    }

    pesan =
      'Data surat beserta rinciannya berhasil dipulihkan kembali.' +
      (daftarBerkas.length > 0
        ? ' Berkas digital yang sebelumnya terhapus tidak ikut kembali karena sudah dihapus dari penyimpanan; unggah ulang berkasnya bila perlu.'
        : '')
  } else if (jenis === 'berkas') {
    return {
      ok: false,
      pesan:
        'Berkas digital tidak bisa dipulihkan karena berkas fisiknya sudah dihapus dari penyimpanan.',
    }
  } else if (jenis === 'backup') {
    return {
      ok: false,
      pesan:
        'Berkas arsip tahunan tidak bisa dipulihkan karena berkas fisiknya sudah dihapus dari penyimpanan.',
    }
  } else {
    return { ok: false, pesan: 'Jenis data pada catatan ini tidak dikenal.' }
  }

  const tandai = await catatPulih(id)
  if (!tandai.ok) {
    return {
      ok: true,
      pesan: `${pesan} Catatan log hapus gagal dihapus (${tandai.galat ?? 'tidak diketahui'}). Jalankan ulang supabase/schema.sql.`,
    }
  }

  revalidatePath('/log-hapus')
  revalidatePath('/modul-a/registrasi/data')
  revalidatePath('/modul-a/master/penduduk')
  revalidatePath('/modul-b/arsip')
  revalidatePath('/modul-b')

  return { ok: true, pesan }
}
