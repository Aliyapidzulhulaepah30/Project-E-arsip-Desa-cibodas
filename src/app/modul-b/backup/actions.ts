'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/utils/supabase/server'
import { daftarBerkasTahun, formatUkuran } from '@/lib/backup-tahunan-modul-b'

const BUCKET_ARSIP = 'arsip-dokumen'
const UKURAN_KELOMPOK = 100

export type HasilHapusBerkasTahun = {
  ok: boolean
  pesan: string
  jumlahBerkas?: number
  totalUkuran?: number
}

function bagiKelompok<T>(daftar: T[], ukuran: number): T[][] {
  const kelompok: T[][] = []
  for (let i = 0; i < daftar.length; i += ukuran) {
    kelompok.push(daftar.slice(i, i + ukuran))
  }
  return kelompok
}

/**
 * Hapus semua berkas digital (objek di bucket + baris document_files) milik
 * surat tahun tertentu agar penyimpanan aplikasi lega. Data surat, sekat, dan
 * riwayat tetap ada; hanya isi berkasnya yang dihapus. Khusus admin.
 */
export async function hapusBerkasTahun(tahun: number): Promise<HasilHapusBerkasTahun> {
  if (!Number.isInteger(tahun) || tahun < 1900 || tahun > 2999) {
    return { ok: false, pesan: 'Tahun tidak valid.' }
  }

  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    return { ok: false, pesan: 'Anda harus login untuk menghapus berkas.' }
  }

  const { data: profil, error: galatProfil } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', user.id)
    .maybeSingle()

  if (galatProfil) {
    console.error('Gagal memeriksa peran admin untuk hapus berkas tahun:', galatProfil.message)
    return { ok: false, pesan: 'Gagal memeriksa hak akses.' }
  }

  if (!profil || profil.role !== 'admin') {
    return { ok: false, pesan: 'Hanya admin yang boleh menghapus berkas.' }
  }

  let dataTahun
  try {
    dataTahun = await daftarBerkasTahun(supabase, tahun)
  } catch (err) {
    console.error('Gagal memuat berkas tahun untuk dihapus:', err)
    return { ok: false, pesan: 'Gagal memuat daftar berkas. Coba lagi beberapa saat.' }
  }

  const { surat, berkas, totalUkuran } = dataTahun

  if (berkas.length === 0) {
    return { ok: false, pesan: `Tidak ada berkas tahun ${tahun} yang perlu dihapus.` }
  }

  const pathUnik = Array.from(
    new Set(berkas.map((item) => item.storage_path).filter((path): path is string => Boolean(path)))
  )

  // 1. Hapus objek di penyimpanan lebih dulu. Bila gagal, metadata dibiarkan
  //    agar daftar berkas tetap cocok dengan isi penyimpanan.
  for (const kelompok of bagiKelompok(pathUnik, UKURAN_KELOMPOK)) {
    const { error } = await supabase.storage.from(BUCKET_ARSIP).remove(kelompok)
    if (error) {
      console.error('Gagal menghapus objek berkas tahun:', error.message)
      return {
        ok: false,
        pesan: `Gagal menghapus berkas dari penyimpanan: ${error.message}`,
      }
    }
  }

  // 2. Hapus baris metadata document_files.
  const idBerkas = berkas.map((item) => item.id)
  for (const kelompok of bagiKelompok(idBerkas, UKURAN_KELOMPOK)) {
    const { error } = await supabase.from('document_files').delete().in('id', kelompok)
    if (error) {
      console.error('Gagal menghapus metadata berkas tahun:', error.message)
      return {
        ok: false,
        pesan: `Berkas sudah dihapus dari penyimpanan, tetapi daftar berkas gagal diperbarui: ${error.message}. Coba lagi.`,
      }
    }
  }

  // 3. Kosongkan rujukan berkas utama di surat yang terdampak.
  const idSurat = Array.from(new Set(berkas.map((item) => item.document_id)))
  const waktuKini = new Date().toISOString()
  const idSuratAda = new Set(surat.map((item) => item.id))
  const suratTerdampak = idSurat.filter((id) => idSuratAda.has(id))

  for (const kelompok of bagiKelompok(suratTerdampak, UKURAN_KELOMPOK)) {
    const { error } = await supabase
      .from('documents')
      .update({ file_url: null, updated_at: waktuKini })
      .in('id', kelompok)

    if (error) {
      console.error('Gagal mengosongkan rujukan berkas surat:', error.message)
    }
  }

  // 4. Catat riwayat pada tiap surat agar jejaknya jelas.
  const barisLog = suratTerdampak.map((documentId) => ({
    document_id: documentId,
    action: 'ubah',
    description: `menghapus berkas arsip tahun ${tahun} setelah backup`,
    performed_by: user.id,
  }))

  for (const kelompok of bagiKelompok(barisLog, UKURAN_KELOMPOK)) {
    const { error } = await supabase.from('document_logs').insert(kelompok)
    if (error) {
      console.error('Gagal mencatat riwayat hapus berkas tahun:', error.message)
    }
  }

  revalidatePath('/modul-b/backup')
  revalidatePath('/modul-b/arsip')
  revalidatePath('/modul-b')
  revalidatePath('/modul-a/registrasi/data')

  return {
    ok: true,
    pesan: `${berkas.length} berkas tahun ${tahun} (${formatUkuran(totalUkuran)}) berhasil dihapus. Data surat dan riwayat tetap ada.`,
    jumlahBerkas: berkas.length,
    totalUkuran,
  }
}
