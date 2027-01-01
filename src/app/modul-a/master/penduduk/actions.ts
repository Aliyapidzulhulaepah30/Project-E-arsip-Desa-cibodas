'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/utils/supabase/server'
import { catatLogHapus, pesanLogHapusGagal } from '@/lib/log-hapus'
import type { HasilHapusData } from '@/app/modul-a/registrasi/actions'

/**
 * Hapus satu data penduduk (admin dan staf). Alasan wajib diisi dan jejak
 * penghapusan dicatat permanen di log_hapus.
 */
export async function hapusPenduduk(id: string, alasan: string): Promise<HasilHapusData> {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return { ok: false, pesan: 'Sesi berakhir. Silakan login kembali.' }

  const idBersih = String(id ?? '').trim()
  const alasanBersih = String(alasan ?? '').trim()
  if (!idBersih) return { ok: false, pesan: 'ID penduduk tidak valid.' }
  if (alasanBersih.length < 5) {
    return { ok: false, pesan: 'Alasan penghapusan wajib diisi (minimal 5 karakter).' }
  }

  // Semua akun yang sudah login (admin dan staf) boleh menghapus data penduduk.

  const { data: pendudukData, error: galatPenduduk } = await supabase
    .from('penduduk')
    .select('*')
    .eq('id', idBersih)
    .maybeSingle()

  if (galatPenduduk) {
    return { ok: false, pesan: `Gagal membaca data penduduk: ${galatPenduduk.message}` }
  }
  if (!pendudukData) {
    return { ok: false, pesan: 'Data penduduk tidak ditemukan. Mungkin sudah dihapus.' }
  }

  const p = pendudukData as {
    id: string
    nik: string
    nama: string
    no_kk: string | null
    tempat_lahir: string | null
    tanggal_lahir: string | null
    jenis_kelamin: string | null
    alamat: string | null
    rt: string | null
    rw: string | null
  }

  const { data: terhapus, error } = await supabase
    .from('penduduk')
    .delete()
    .eq('id', idBersih)
    .select('id')

  if (error) {
    console.error('Gagal menghapus penduduk:', error.message)
    return { ok: false, pesan: `Gagal menghapus data penduduk: ${error.message}` }
  }
  if (!terhapus || terhapus.length === 0) {
    return { ok: false, pesan: 'Data penduduk tidak dapat dihapus. Pastikan akun Anda terdaftar di profil aplikasi.' }
  }

  const log = await catatLogHapus({
    jenisData: 'penduduk',
    dataId: p.id,
    judul: `Data penduduk ${p.nama} (NIK ${p.nik})`,
    alasan: alasanBersih,
    rincian: {
      nama: p.nama,
      nik: p.nik,
      no_kk: p.no_kk,
      tempat_lahir: p.tempat_lahir,
      tanggal_lahir: p.tanggal_lahir,
      jenis_kelamin: p.jenis_kelamin,
      alamat: p.alamat,
      rt: p.rt,
      rw: p.rw,
    },
    dataLengkap: { penduduk: pendudukData },
  })

  revalidatePath('/modul-a/master/penduduk')

  if (!log.ok) {
    return { ok: true, pesan: pesanLogHapusGagal(log.galat) }
  }
  return { ok: true, pesan: 'Data penduduk dihapus permanen. Riwayat penghapusan tercatat.' }
}
