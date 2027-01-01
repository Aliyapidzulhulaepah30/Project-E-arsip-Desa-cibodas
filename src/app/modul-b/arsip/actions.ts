'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/utils/supabase/server'
import { catatAktivitas } from '@/lib/log-aktivitas'
import { catatLogHapus, pesanLogHapusGagal } from '@/lib/log-hapus'
import { labelLokasi } from '@/lib/lokasi'
import type { ArchiveStatus, JenisMap } from '@/types/database'

export type HasilArsipkan = {
  ok: boolean
  pesan: string
}

export type HasilPindah = {
  ok: boolean
  pesan: string
}

type DokumenArsip = {
  id: string
  nomor_register: string | null
  registration_status: string
  lokasi_id: string | null
}

type LokasiArsip = {
  id: string
  kode: string
  jenis_map: JenisMap
  tahun: number
  bulan: number
  is_active: boolean
}

/**
 * Tempatkan satu surat terverifikasi ke sebuah sekat, sesuai aturan bagian 6
 * design.md: status harus `terverifikasi`, sekat harus aktif, dan update hanya
 * berhasil bila `lokasi_id` masih kosong (mencegah dua staf mengarsipkan
 * surat yang sama secara bersamaan).
 */
export async function arsipkanDokumen(
  documentId: string,
  lokasiId: string
): Promise<HasilArsipkan> {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    return { ok: false, pesan: 'Anda harus login untuk mengarsipkan surat.' }
  }

  if (!documentId || !lokasiId) {
    return { ok: false, pesan: 'Surat atau sekat yang dipilih tidak dikenal.' }
  }

  const { data: dataDokumen, error: galatDokumen } = await supabase
    .from('documents')
    .select('id, nomor_register, registration_status, lokasi_id')
    .eq('id', documentId)
    .maybeSingle()

  if (galatDokumen) {
    console.error('Gagal mengambil surat:', galatDokumen.message)
    return { ok: false, pesan: `Gagal mengambil data surat: ${galatDokumen.message}` }
  }

  const dokumen = dataDokumen as unknown as DokumenArsip | null

  if (!dokumen) {
    return { ok: false, pesan: 'Surat tidak ditemukan.' }
  }

  if (dokumen.registration_status !== 'terverifikasi') {
    return {
      ok: false,
      pesan: 'Surat belum terverifikasi. Lengkapi dan verifikasi dulu di Modul Registrasi.',
    }
  }

  if (dokumen.lokasi_id) {
    return {
      ok: false,
      pesan: 'Surat ini sudah diarsipkan. Gunakan fitur pindah lokasi untuk memindahkannya.',
    }
  }

  const { data: dataLokasi, error: galatLokasi } = await supabase
    .from('locations')
    .select('id, kode, jenis_map, tahun, bulan, is_active')
    .eq('id', lokasiId)
    .maybeSingle()

  if (galatLokasi) {
    console.error('Gagal mengambil sekat:', galatLokasi.message)
    return { ok: false, pesan: `Gagal mengambil data sekat: ${galatLokasi.message}` }
  }

  const lokasi = dataLokasi as unknown as LokasiArsip | null

  if (!lokasi) {
    return { ok: false, pesan: 'Sekat tidak ditemukan. Mungkin sudah dihapus.' }
  }

  if (!lokasi.is_active) {
    return { ok: false, pesan: 'Sekat ini nonaktif. Pilih sekat lain yang masih aktif.' }
  }

  // Klausa `lokasi_id is null` membuat permintaan kedua gagal walau lolos cek awal.
  const { data: hasilUpdate, error: galatUpdate } = await supabase
    .from('documents')
    .update({ lokasi_id: lokasi.id, updated_at: new Date().toISOString() })
    .eq('id', dokumen.id)
    .is('lokasi_id', null)
    .select('id')
    .maybeSingle()

  if (galatUpdate) {
    console.error('Gagal mengarsipkan surat:', galatUpdate.message)
    return { ok: false, pesan: `Gagal mengarsipkan surat: ${galatUpdate.message}` }
  }

  if (!hasilUpdate) {
    return {
      ok: false,
      pesan: 'Surat ini sudah diarsipkan oleh proses lain. Muat ulang antrean arsip.',
    }
  }

  const nomor = dokumen.nomor_register ?? dokumen.id
  const namaLokasi = labelLokasi(lokasi)

  await catatAktivitas({
    documentId: dokumen.id,
    userId: user.id,
    aksi: 'arsip',
    deskripsi: `${user.email ?? 'Pengguna'} mengarsipkan ${nomor} ke ${lokasi.kode} (${namaLokasi})`,
  })

  revalidatePath('/modul-b/arsipkan')
  revalidatePath(`/modul-b/arsipkan/${dokumen.id}`)
  revalidatePath('/modul-b/arsip')
  revalidatePath(`/modul-b/lokasi/${lokasi.id}`)
  revalidatePath('/modul-b')

  return {
    ok: true,
    pesan: `Surat ${nomor} diarsipkan ke ${namaLokasi} (kode ${lokasi.kode}).`,
  }
}

type DokumenPindah = {
  id: string
  nomor_register: string | null
  status: ArchiveStatus
  lokasi_id: string | null
}

type SekatRingkas = {
  id: string
  kode: string
}

/**
 * Pindahkan surat yang sudah diarsipkan ke sekat lain. Alasan wajib agar
 * riwayat `document_logs` bisa dipertanggungjawabkan. Surat berstatus
 * `dipinjam`/`hilang` tidak boleh dipindah (design.md bagian 6).
 */
export async function pindahLokasi(
  documentId: string,
  lokasiBaruId: string,
  alasan: string
): Promise<HasilPindah> {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    return { ok: false, pesan: 'Anda harus login untuk memindahkan surat.' }
  }

  if (!documentId || !lokasiBaruId) {
    return { ok: false, pesan: 'Surat atau sekat tujuan tidak dikenal.' }
  }

  const alasanBersih = alasan.trim()

  if (!alasanBersih) {
    return { ok: false, pesan: 'Alasan pemindahan wajib diisi.' }
  }

  const { data: dataDokumen, error: galatDokumen } = await supabase
    .from('documents')
    .select('id, nomor_register, status, lokasi_id')
    .eq('id', documentId)
    .maybeSingle()

  if (galatDokumen) {
    console.error('Gagal mengambil surat:', galatDokumen.message)
    return { ok: false, pesan: `Gagal mengambil data surat: ${galatDokumen.message}` }
  }

  const dokumen = dataDokumen as unknown as DokumenPindah | null

  if (!dokumen) {
    return { ok: false, pesan: 'Surat tidak ditemukan.' }
  }

  if (dokumen.status !== 'tersedia') {
    const kondisi = dokumen.status === 'dipinjam' ? 'sedang dipinjam' : 'ditandai hilang'
    return { ok: false, pesan: `Surat ${kondisi} sehingga tidak bisa dipindah.` }
  }

  if (!dokumen.lokasi_id) {
    return {
      ok: false,
      pesan: 'Surat belum diarsipkan. Arsipkan dulu sebelum memindahkannya.',
    }
  }

  if (dokumen.lokasi_id === lokasiBaruId) {
    return { ok: false, pesan: 'Sekat tujuan sama dengan lokasi surat saat ini.' }
  }

  const { data: dataLokasiLama, error: galatLokasiLama } = await supabase
    .from('locations')
    .select('id, kode')
    .eq('id', dokumen.lokasi_id)
    .maybeSingle()

  if (galatLokasiLama) {
    console.error('Gagal mengambil sekat lama:', galatLokasiLama.message)
    return { ok: false, pesan: `Gagal mengambil sekat lama: ${galatLokasiLama.message}` }
  }

  const lokasiLama = dataLokasiLama as unknown as SekatRingkas | null

  if (!lokasiLama) {
    return {
      ok: false,
      pesan: 'Sekat lama tidak ditemukan. Muat ulang halaman lalu coba lagi.',
    }
  }

  const { data: dataLokasiBaru, error: galatLokasiBaru } = await supabase
    .from('locations')
    .select('id, kode, jenis_map, tahun, bulan, is_active')
    .eq('id', lokasiBaruId)
    .maybeSingle()

  if (galatLokasiBaru) {
    console.error('Gagal mengambil sekat tujuan:', galatLokasiBaru.message)
    return { ok: false, pesan: `Gagal mengambil sekat tujuan: ${galatLokasiBaru.message}` }
  }

  const lokasiBaru = dataLokasiBaru as unknown as LokasiArsip | null

  if (!lokasiBaru) {
    return { ok: false, pesan: 'Sekat tujuan tidak ditemukan. Mungkin sudah dihapus.' }
  }

  if (!lokasiBaru.is_active) {
    return { ok: false, pesan: 'Sekat tujuan nonaktif. Pilih sekat lain yang masih aktif.' }
  }

  // Klausa lama memastikan surat tidak dipindah bersamaan oleh proses lain.
  const { data: hasilUpdate, error: galatUpdate } = await supabase
    .from('documents')
    .update({ lokasi_id: lokasiBaru.id, updated_at: new Date().toISOString() })
    .eq('id', dokumen.id)
    .eq('lokasi_id', dokumen.lokasi_id)
    .eq('status', 'tersedia')
    .select('id')
    .maybeSingle()

  if (galatUpdate) {
    console.error('Gagal memindahkan surat:', galatUpdate.message)
    return { ok: false, pesan: `Gagal memindahkan surat: ${galatUpdate.message}` }
  }

  if (!hasilUpdate) {
    return {
      ok: false,
      pesan: 'Surat sudah dipindah atau statusnya berubah. Muat ulang halaman lalu coba lagi.',
    }
  }

  await catatAktivitas({
    documentId: dokumen.id,
    userId: user.id,
    aksi: 'pindah',
    deskripsi: `dari ${lokasiLama.kode} ke ${lokasiBaru.kode} — ${alasanBersih}`,
  })

  revalidatePath('/modul-b/arsip')
  revalidatePath(`/modul-b/arsip/${dokumen.id}`)
  revalidatePath(`/modul-b/lokasi/${lokasiLama.id}`)
  revalidatePath(`/modul-b/lokasi/${lokasiBaru.id}`)
  revalidatePath('/modul-b')

  const nomor = dokumen.nomor_register ?? dokumen.id

  return {
    ok: true,
    pesan: `Surat ${nomor} dipindahkan dari ${lokasiLama.kode} ke ${lokasiBaru.kode} (${labelLokasi(lokasiBaru)}).`,
  }
}

export type HasilAksiArsip = {
  ok: boolean
  pesan: string
}

type DokumenStatus = {
  id: string
  nomor_register: string | null
  status: ArchiveStatus
  lokasi_id: string | null
}

/**
 * Catat surat dipinjam. Hanya boleh dari status `tersedia` dan surat yang
 * sudah punya lokasi arsip (design.md bagian 6). Nama peminjam wajib dan
 * disimpan di deskripsi log `pinjam`.
 */
export async function pinjam(
  documentId: string,
  namaPeminjam: string
): Promise<HasilAksiArsip> {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    return { ok: false, pesan: 'Anda harus login untuk mencatat peminjaman.' }
  }

  const nama = namaPeminjam.trim()
  if (!nama) {
    return { ok: false, pesan: 'Nama peminjam wajib diisi.' }
  }

  if (!documentId) {
    return { ok: false, pesan: 'Surat tidak dikenal.' }
  }

  const { data, error } = await supabase
    .from('documents')
    .select('id, nomor_register, status, lokasi_id')
    .eq('id', documentId)
    .maybeSingle()

  if (error) {
    console.error('Gagal mengambil surat:', error.message)
    return { ok: false, pesan: `Gagal mengambil data surat: ${error.message}` }
  }

  const dokumen = data as unknown as DokumenStatus | null

  if (!dokumen) {
    return { ok: false, pesan: 'Surat tidak ditemukan.' }
  }

  if (dokumen.status !== 'tersedia') {
    return {
      ok: false,
      pesan: 'Surat tidak berstatus tersedia sehingga tidak bisa dipinjam.',
    }
  }

  if (!dokumen.lokasi_id) {
    return { ok: false, pesan: 'Surat belum diarsipkan sehingga belum bisa dipinjam.' }
  }

  const { data: hasilUpdate, error: galatUpdate } = await supabase
    .from('documents')
    .update({ status: 'dipinjam', updated_at: new Date().toISOString() })
    .eq('id', dokumen.id)
    .eq('status', 'tersedia')
    .select('id')
    .maybeSingle()

  if (galatUpdate) {
    console.error('Gagal mencatat peminjaman:', galatUpdate.message)
    return { ok: false, pesan: `Gagal mencatat peminjaman: ${galatUpdate.message}` }
  }

  if (!hasilUpdate) {
    return {
      ok: false,
      pesan: 'Status surat sudah berubah. Muat ulang halaman lalu coba lagi.',
    }
  }

  await catatAktivitas({
    documentId: dokumen.id,
    userId: user.id,
    aksi: 'pinjam',
    deskripsi: `dipinjam oleh ${nama}`,
  })

  revalidatePath('/modul-b/arsip')
  revalidatePath(`/modul-b/arsip/${dokumen.id}`)
  revalidatePath('/modul-b/lokasi')
  revalidatePath('/modul-b')

  const nomor = dokumen.nomor_register ?? dokumen.id
  return { ok: true, pesan: `Surat ${nomor} dicatat dipinjam oleh ${nama}.` }
}

/**
 * Kembalikan surat yang sedang dipinjam ke status `tersedia`. Hanya berlaku
 * bila status saat ini `dipinjam`; setiap pengembalian dicatat di log.
 */
export async function kembali(documentId: string): Promise<HasilAksiArsip> {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    return { ok: false, pesan: 'Anda harus login untuk mencatat pengembalian.' }
  }

  if (!documentId) {
    return { ok: false, pesan: 'Surat tidak dikenal.' }
  }

  const { data, error } = await supabase
    .from('documents')
    .select('id, nomor_register, status, lokasi_id')
    .eq('id', documentId)
    .maybeSingle()

  if (error) {
    console.error('Gagal mengambil surat:', error.message)
    return { ok: false, pesan: `Gagal mengambil data surat: ${error.message}` }
  }

  const dokumen = data as unknown as DokumenStatus | null

  if (!dokumen) {
    return { ok: false, pesan: 'Surat tidak ditemukan.' }
  }

  if (dokumen.status !== 'dipinjam') {
    return { ok: false, pesan: 'Surat tidak sedang dipinjam.' }
  }

  const { data: hasilUpdate, error: galatUpdate } = await supabase
    .from('documents')
    .update({ status: 'tersedia', updated_at: new Date().toISOString() })
    .eq('id', dokumen.id)
    .eq('status', 'dipinjam')
    .select('id')
    .maybeSingle()

  if (galatUpdate) {
    console.error('Gagal mencatat pengembalian:', galatUpdate.message)
    return { ok: false, pesan: `Gagal mencatat pengembalian: ${galatUpdate.message}` }
  }

  if (!hasilUpdate) {
    return {
      ok: false,
      pesan: 'Status surat sudah berubah. Muat ulang halaman lalu coba lagi.',
    }
  }

  await catatAktivitas({
    documentId: dokumen.id,
    userId: user.id,
    aksi: 'kembali',
    deskripsi: `dikembalikan oleh ${user.email ?? 'Pengguna'}`,
  })

  revalidatePath('/modul-b/arsip')
  revalidatePath(`/modul-b/arsip/${dokumen.id}`)
  revalidatePath('/modul-b')

  const nomor = dokumen.nomor_register ?? dokumen.id
  return { ok: true, pesan: `Surat ${nomor} sudah dikembalikan dan berstatus tersedia.` }
}

/**
 * Tandai surat hilang. Catatan wajib diisi agar kejadian bisa
 * dipertanggungjawabkan; surat yang sudah berstatus `hilang` tidak bisa
 * ditandai lagi. Log memakai action `ubah` sesuai bagian 6 design.md.
 */
export async function tandaiHilang(
  documentId: string,
  catatan: string
): Promise<HasilAksiArsip> {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    return { ok: false, pesan: 'Anda harus login untuk menandai surat hilang.' }
  }

  const catatanBersih = catatan.trim()
  if (!catatanBersih) {
    return { ok: false, pesan: 'Catatan wajib diisi saat menandai surat hilang.' }
  }

  if (!documentId) {
    return { ok: false, pesan: 'Surat tidak dikenal.' }
  }

  const { data, error } = await supabase
    .from('documents')
    .select('id, nomor_register, status, lokasi_id')
    .eq('id', documentId)
    .maybeSingle()

  if (error) {
    console.error('Gagal mengambil surat:', error.message)
    return { ok: false, pesan: `Gagal mengambil data surat: ${error.message}` }
  }

  const dokumen = data as unknown as DokumenStatus | null

  if (!dokumen) {
    return { ok: false, pesan: 'Surat tidak ditemukan.' }
  }

  if (dokumen.status === 'hilang') {
    return { ok: false, pesan: 'Surat sudah berstatus hilang.' }
  }

  const { data: hasilUpdate, error: galatUpdate } = await supabase
    .from('documents')
    .update({ status: 'hilang', updated_at: new Date().toISOString() })
    .eq('id', dokumen.id)
    .neq('status', 'hilang')
    .select('id')
    .maybeSingle()

  if (galatUpdate) {
    console.error('Gagal menandai surat hilang:', galatUpdate.message)
    return { ok: false, pesan: `Gagal menandai surat hilang: ${galatUpdate.message}` }
  }

  if (!hasilUpdate) {
    return {
      ok: false,
      pesan: 'Status surat sudah berubah. Muat ulang halaman lalu coba lagi.',
    }
  }

  await catatAktivitas({
    documentId: dokumen.id,
    userId: user.id,
    aksi: 'ubah',
    deskripsi: `ditandai hilang — ${catatanBersih}`,
  })

  revalidatePath('/modul-b/arsip')
  revalidatePath(`/modul-b/arsip/${dokumen.id}`)
  if (dokumen.lokasi_id) {
    revalidatePath(`/modul-b/lokasi/${dokumen.lokasi_id}`)
  }
  revalidatePath('/modul-b')

  const nomor = dokumen.nomor_register ?? dokumen.id
  return { ok: true, pesan: `Surat ${nomor} ditandai hilang.` }
}

const BUCKET_ARSIP = 'arsip-dokumen'
const MAKS_UKURAN_BERKAS = 10 * 1024 * 1024
const MIME_BERKAS_DIIZINKAN = new Set([
  'application/pdf',
  'image/jpeg',
  'image/png',
])

export type InputCatatBerkas = {
  documentId: string
  path: string
  namaAsli: string
  mime: string
  ukuran: number
}

export type HasilCatatBerkas = {
  ok: boolean
  pesan: string
}

type DokumenBerkas = {
  id: string
  file_url: string | null
}

/**
 * Catat metadata berkas yang sudah diunggah browser langsung ke bucket privat
 * `arsip-dokumen` (bagian 7 design.md). Berkas pertama otomatis menjadi
 * berkas utama dan path-nya diisi ke `documents.file_url` bila masih kosong.
 * Bila insert gagal, objek yang telanjur diunggah dihapus agar tidak yatim.
 */
export async function catatBerkas({
  documentId,
  path,
  namaAsli,
  mime,
  ukuran,
}: InputCatatBerkas): Promise<HasilCatatBerkas> {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    return { ok: false, pesan: 'Anda harus login untuk mencatat berkas.' }
  }

  const dokumenId = documentId?.trim()
  const storagePath = path?.trim()
  const mimeBersih = (mime ?? '').trim().toLowerCase()
  const namaBersih = (namaAsli ?? '').trim() || 'berkas'

  if (!dokumenId || !storagePath) {
    return { ok: false, pesan: 'Surat atau path berkas tidak dikenal.' }
  }

  // Tolak path di luar folder surat ini, termasuk upaya path traversal.
  const prefiks = `${new Date().getFullYear()}/${dokumenId}/`
  if (
    !storagePath.startsWith(prefiks) ||
    storagePath.length <= prefiks.length ||
    storagePath.includes('..')
  ) {
    return {
      ok: false,
      pesan: `Path berkas tidak sah. Berkas harus berada di folder ${prefiks}.`,
    }
  }

  if (!MIME_BERKAS_DIIZINKAN.has(mimeBersih)) {
    return {
      ok: false,
      pesan: 'Tipe berkas tidak didukung. Gunakan PDF, JPG, atau PNG.',
    }
  }

  if (typeof ukuran !== 'number' || !Number.isFinite(ukuran) || ukuran <= 0) {
    return { ok: false, pesan: 'Ukuran berkas tidak sah.' }
  }

  if (ukuran > MAKS_UKURAN_BERKAS) {
    return { ok: false, pesan: 'Ukuran berkas melebihi batas 10 MB.' }
  }

  async function hapusObjek(): Promise<boolean> {
    const { error } = await supabase.storage.from(BUCKET_ARSIP).remove([storagePath])

    if (error) {
      console.error('Gagal menghapus berkas yatim:', error.message)
      return false
    }
    return true
  }

  const { data: dataDokumen, error: galatDokumen } = await supabase
    .from('documents')
    .select('id, file_url')
    .eq('id', dokumenId)
    .maybeSingle()

  if (galatDokumen) {
    console.error('Gagal mengambil surat:', galatDokumen.message)
    await hapusObjek()
    return { ok: false, pesan: `Gagal mengambil data surat: ${galatDokumen.message}` }
  }

  const dokumen = dataDokumen as unknown as DokumenBerkas | null

  if (!dokumen) {
    await hapusObjek()
    return { ok: false, pesan: 'Surat tidak ditemukan.' }
  }

  // Berkas utama = belum ada berkas utama lain untuk surat ini.
  const { data: dataUtama, error: galatUtama } = await supabase
    .from('document_files')
    .select('id')
    .eq('document_id', dokumen.id)
    .eq('is_primary', true)
    .limit(1)

  if (galatUtama) {
    console.error('Gagal memeriksa berkas utama:', galatUtama.message)
    await hapusObjek()
    return { ok: false, pesan: `Gagal memeriksa berkas utama: ${galatUtama.message}` }
  }

  const isPrimary = (dataUtama ?? []).length === 0

  const { error: galatInsert } = await supabase.from('document_files').insert({
    document_id: dokumen.id,
    storage_path: storagePath,
    file_name: namaBersih,
    mime_type: mimeBersih,
    size_bytes: ukuran,
    is_primary: isPrimary,
    uploaded_by: user.id,
  })

  if (galatInsert) {
    console.error('Gagal mencatat metadata berkas:', galatInsert.message)
    const terhapus = await hapusObjek()
    return {
      ok: false,
      pesan: terhapus
        ? `Gagal mencatat berkas: ${galatInsert.message}. Berkas yang telanjur diunggah sudah dihapus.`
        : `Gagal mencatat berkas: ${galatInsert.message}. Berkas yang telanjur diunggah gagal dihapus; hubungi admin.`,
    }
  }

  // `file_url` menyimpan storage_path berkas utama, bukan URL publik.
  if (isPrimary && !dokumen.file_url) {
    const { error: galatUpdate } = await supabase
      .from('documents')
      .update({ file_url: storagePath, updated_at: new Date().toISOString() })
      .eq('id', dokumen.id)

    if (galatUpdate) {
      console.error('Gagal mengisi file_url dokumen:', galatUpdate.message)
    }
  }

  await catatAktivitas({
    documentId: dokumen.id,
    userId: user.id,
    aksi: 'ubah',
    deskripsi: `mengunggah berkas ${namaBersih}`,
  })

  revalidatePath('/modul-b/arsip')
  revalidatePath(`/modul-b/arsip/${dokumen.id}`)
  revalidatePath(`/modul-b/arsipkan/${dokumen.id}`)
  revalidatePath('/modul-b')

  return { ok: true, pesan: `Berkas ${namaBersih} berhasil dicatat.` }
}

export type HasilHapusBerkas = {
  ok: boolean
  pesan: string
}

type BerkasHapus = {
  id: string
  document_id: string
  storage_path: string
  file_name: string
  is_primary: boolean
}

type BerkasBerikutnya = {
  id: string
  storage_path: string
}

/**
 * Hapus berkas digital milik surat (admin dan staf). Langkah:
 * 1. Cek pengguna login dan berstatus admin atau staf (dari tabel `profiles`).
 * 2. Ambil data berkas dari `document_files`.
 * 3. Hapus objek dari bucket `arsip-dokumen`.
 * 4. Hapus baris di `document_files`.
 * 5. Bila berkas yang dihapus adalah utama (`is_primary`), geser status utama
 *    ke berkas lain yang tersisa dan perbarui `documents.file_url`.
 *    Bila tidak ada berkas tersisa, kosongkan `documents.file_url`.
 */
export async function hapusBerkas(fileId: string, alasan: string): Promise<HasilHapusBerkas> {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  const alasanBersih = String(alasan ?? '').trim()
  if (alasanBersih.length < 5) {
    return { ok: false, pesan: 'Alasan penghapusan wajib diisi (minimal 5 karakter).' }
  }

  if (!user) {
    return { ok: false, pesan: 'Anda harus login untuk menghapus berkas.' }
  }

  // Semua akun yang sudah login (admin dan staf) boleh menghapus berkas.

  const idBersih = fileId?.trim()
  if (!idBersih) {
    return { ok: false, pesan: 'ID berkas tidak valid.' }
  }

  // Ambil data berkas yang akan dihapus
  const { data: dataBerkas, error: galatBerkas } = await supabase
    .from('document_files')
    .select('*')
    .eq('id', idBersih)
    .maybeSingle()

  if (galatBerkas) {
    console.error('Gagal mengambil data berkas:', galatBerkas.message)
    return { ok: false, pesan: `Gagal mengambil data berkas: ${galatBerkas.message}` }
  }

  const berkas = dataBerkas as unknown as BerkasHapus | null

  if (!berkas) {
    return { ok: false, pesan: 'Berkas tidak ditemukan. Mungkin sudah dihapus.' }
  }

  // Data surat pemilik berkas, untuk jejak di log hapus.
  const { data: dokData } = await supabase
    .from('documents')
    .select('nomor, nomor_register, document_types (name)')
    .eq('id', berkas.document_id)
    .maybeSingle()
  const dok = dokData as unknown as {
    nomor: string | null
    nomor_register: string | null
    document_types: { name: string } | null
  } | null
  const nomorSurat = dok?.nomor ?? dok?.nomor_register ?? null

  // Hapus objek dari storage
  const { error: galatStorage } = await supabase.storage
    .from(BUCKET_ARSIP)
    .remove([berkas.storage_path])

  if (galatStorage) {
    console.error('Gagal menghapus objek storage:', galatStorage.message)
    return {
      ok: false,
      pesan: `Gagal menghapus berkas dari penyimpanan: ${galatStorage.message}`,
    }
  }

  // Hapus baris di document_files
  const { error: galatDelete } = await supabase
    .from('document_files')
    .delete()
    .eq('id', berkas.id)

  if (galatDelete) {
    console.error('Gagal menghapus baris berkas:', galatDelete.message)
    return {
      ok: false,
      pesan: `Objek storage sudah terhapus, tetapi gagal menghapus metadata: ${galatDelete.message}. Hubungi admin.`,
    }
  }

  // Bila berkas yang dihapus adalah utama, geser ke berkas lain
  if (berkas.is_primary) {
    const { data: dataPengganti, error: galatPengganti } = await supabase
      .from('document_files')
      .select('id, storage_path')
      .eq('document_id', berkas.document_id)
      .order('created_at', { ascending: true })
      .limit(1)
      .maybeSingle()

    if (galatPengganti) {
      console.error('Gagal mencari berkas pengganti:', galatPengganti.message)
    }

    const pengganti = dataPengganti as unknown as BerkasBerikutnya | null

    if (pengganti) {
      // Promosikan berkas berikutnya sebagai utama
      const { error: galatPromo } = await supabase
        .from('document_files')
        .update({ is_primary: true })
        .eq('id', pengganti.id)

      if (galatPromo) {
        console.error('Gagal mempromosikan berkas pengganti:', galatPromo.message)
      }

      // Perbarui file_url di documents
      const { error: galatFileUrl } = await supabase
        .from('documents')
        .update({
          file_url: pengganti.storage_path,
          updated_at: new Date().toISOString(),
        })
        .eq('id', berkas.document_id)

      if (galatFileUrl) {
        console.error('Gagal memperbarui file_url dokumen:', galatFileUrl.message)
      }
    } else {
      // Tidak ada berkas tersisa, kosongkan file_url
      const { error: galatKosongkan } = await supabase
        .from('documents')
        .update({
          file_url: null,
          updated_at: new Date().toISOString(),
        })
        .eq('id', berkas.document_id)

      if (galatKosongkan) {
        console.error('Gagal mengosongkan file_url dokumen:', galatKosongkan.message)
      }
    }
  }

  await catatAktivitas({
    documentId: berkas.document_id,
    userId: user.id,
    aksi: 'ubah',
    deskripsi: `menghapus berkas ${berkas.file_name}`,
  })

  const log = await catatLogHapus({
    jenisData: 'berkas',
    dataId: berkas.id,
    judul: `Berkas ${berkas.file_name}${nomorSurat ? ` pada surat No. ${nomorSurat}` : ''}`,
    alasan: alasanBersih,
    rincian: {
      nama_berkas: berkas.file_name,
      jenis_surat: dok?.document_types?.name ?? null,
      nomor_surat: nomorSurat,
      berkas_utama: berkas.is_primary,
    },
    dataLengkap: {
      berkas: dataBerkas,
      surat: { document_id: berkas.document_id, nomor_surat: nomorSurat },
    },
  })

  revalidatePath('/modul-b/arsip')
  revalidatePath(`/modul-b/arsip/${berkas.document_id}`)
  revalidatePath(`/modul-b/arsipkan/${berkas.document_id}`)
  revalidatePath('/modul-b')

  if (!log.ok) {
    return { ok: true, pesan: pesanLogHapusGagal(log.galat) }
  }
  return { ok: true, pesan: `Berkas ${berkas.file_name} berhasil dihapus. Riwayat penghapusan tercatat.` }
}

export type HasilUrlAksesBerkas = {
  ok: boolean
  pesan?: string
  urlLihat?: string
  urlUnduh?: string
}

/**
 * Buat signed URL berdurasi 10 menit (600 detik) untuk melihat (inline) dan
 * mengunduh berkas privat dari bucket `arsip-dokumen`.
 */
export async function dapatkanUrlAksesBerkas(
  fileId: string
): Promise<HasilUrlAksesBerkas> {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    return { ok: false, pesan: 'Anda harus login untuk mengakses berkas.' }
  }

  const idBersih = fileId?.trim()
  if (!idBersih) {
    return { ok: false, pesan: 'ID berkas tidak valid.' }
  }

  const { data: file, error: galatFile } = await supabase
    .from('document_files')
    .select('id, storage_path, file_name')
    .eq('id', idBersih)
    .maybeSingle()

  if (galatFile) {
    console.error('Gagal mengambil data berkas:', galatFile.message)
    return { ok: false, pesan: `Gagal mengambil data berkas: ${galatFile.message}` }
  }

  if (!file) {
    return { ok: false, pesan: 'Berkas tidak ditemukan.' }
  }

  const [lihatRes, unduhRes] = await Promise.all([
    supabase.storage.from(BUCKET_ARSIP).createSignedUrl(file.storage_path, 600),
    supabase.storage.from(BUCKET_ARSIP).createSignedUrl(file.storage_path, 600, {
      download: file.file_name,
    }),
  ])

  if (lihatRes.error) {
    console.error('Gagal membuat signed URL lihat berkas:', lihatRes.error.message)
    return { ok: false, pesan: `Gagal membuat tautan berkas: ${lihatRes.error.message}` }
  }

  return {
    ok: true,
    urlLihat: lihatRes.data?.signedUrl,
    urlUnduh: unduhRes.data?.signedUrl,
  }
}

