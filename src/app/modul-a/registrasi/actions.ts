'use server'

import { redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'
import { createClient } from '@/utils/supabase/server'
import { catatAktivitas } from '@/lib/log-aktivitas'
import { catatLogHapus, pesanLogHapusGagal } from '@/lib/log-hapus'
import { formatNomorSurat, getSkType } from '@/lib/sk-types'
import { periksaKelengkapan } from '@/lib/kelengkapan-surat'

type PayloadRegistrasi = {
  code: string
  header: Record<string, string | null>
  detail: Record<string, string | number | null>
}

type HasilSimpan =
  | { ok: true; id: string; nomor: string }
  | { ok: false; error: string }

/** Ambil angka urut dari nomor lama, mis. "474.3 / 007 / Kesra" -> 7. */
function angkaUrutNomor(nilai: unknown): number {
  if (nilai === null || nilai === undefined) return 0
  const cocok = /\/\s*(\d+)\s*\//.exec(String(nilai))
  return cocok ? Number(cocok[1]) : 0
}

/** Pratinjau nomor surat berikutnya untuk form (tidak menaikkan nomor urut). */
export async function pratinjauNomorSurat(
  code: string,
  tanggal?: string
): Promise<{ ok: boolean; nomor?: string; error?: string }> {
  const config = getSkType(code)
  if (!config) return { ok: false, error: 'Jenis surat tidak dikenal.' }

  const supabase = await createClient()
  const { data: docType, error: docTypeError } = await supabase
    .from('document_types')
    .select('id')
    .eq('code', code)
    .maybeSingle()

  if (docTypeError || !docType) {
    return { ok: false, error: `Jenis surat "${code}" belum ada di master document_types.` }
  }

  // Sama dengan fungsi database: nomor berikutnya lanjut dari nomor terakhir
  // (termasuk nomor lama yang ditulis manual) atau jumlah antrean surat.
  // Tidak reset ke 001 tiap ganti tahun.
  void tanggal
  let terakhir = 0
  let total = 0
  const UKURAN = 1000
  for (let mulai = 0; ; mulai += UKURAN) {
    const { data, error } = await supabase
      .from('documents')
      .select('nomor, nomor_register, nomor_urut_global')
      .order('id', { ascending: true })
      .range(mulai, mulai + UKURAN - 1)

    if (error) {
      if (error.code === '42703' || error.code === 'PGRST204') {
        return {
          ok: false,
          error: 'Kolom nomor surat otomatis belum ada di database. Jalankan ulang supabase/schema.sql di Supabase.',
        }
      }
      return { ok: false, error: error.message }
    }

    const baris = (data ?? []) as {
      nomor: string | null
      nomor_register: string | null
      nomor_urut_global: number | null
    }[]
    for (const row of baris) {
      total += 1
      terakhir = Math.max(
        terakhir,
        Number(row.nomor_urut_global ?? 0) || 0,
        angkaUrutNomor(row.nomor),
        angkaUrutNomor(row.nomor_register)
      )
    }
    if (baris.length < UKURAN) break
  }

  const urut = Math.max(terakhir, total) + 1
  return { ok: true, nomor: formatNomorSurat(config.kodeKlasifikasi, urut, config.kodeUnit) }
}

/**
 * Simpan surat baru melalui satu fungsi database (transaksi + FOR UPDATE).
 * Nomor surat dibuat di database, bukan dari isian form, sehingga tidak bisa
 * diubah manual dan tidak bentrok walau dua admin menyimpan bersamaan.
 */
export async function simpanRegistrasiSurat(payload: PayloadRegistrasi): Promise<HasilSimpan> {
  const config = getSkType(payload.code)
  if (!config) return { ok: false, error: `Jenis surat tidak dikenal: ${payload.code}` }

  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return { ok: false, error: 'Sesi berakhir. Silakan login kembali.' }

  const { data: docType, error: docTypeError } = await supabase
    .from('document_types')
    .select('id')
    .eq('code', payload.code)
    .single()

  if (docTypeError || !docType) {
    return {
      ok: false,
      error: `Jenis surat "${payload.code}" tidak ditemukan di tabel document_types.`,
    }
  }

  const tanggal =
    payload.header.tanggal && /^\d{4}-\d{2}-\d{2}/.test(payload.header.tanggal)
      ? payload.header.tanggal
      : new Date().toISOString().slice(0, 10)

  const header = {
    penandatangan_jabatan: payload.header.penandatangan_jabatan ?? null,
    penandatangan_nama: payload.header.penandatangan_nama ?? null,
    penandatangan_nipd: payload.header.penandatangan_nipd ?? null,
  }

  const { data: hasil, error } = await supabase.rpc('simpan_dokumen_surat', {
    p_document_type_id: docType.id,
    p_kode_klasifikasi: config.kodeKlasifikasi,
    p_kode_unit: config.kodeUnit,
    p_tanggal: tanggal,
    p_detail_table: config.detailTable,
    p_header: header,
    p_detail: payload.detail,
    p_created_by: user.id,
  })

  if (error) {
    if (error.code === '42883' || error.code === 'PGRST202') {
      return {
        ok: false,
        error:
          'Fungsi nomor surat otomatis belum ada di database. Jalankan ulang supabase/schema.sql di Supabase.',
      }
    }
    if (error.code === '23505') {
      return {
        ok: false,
        error: 'Nomor surat sudah dipakai pada tahun yang sama. Silakan simpan ulang.',
      }
    }
    return { ok: false, error: error.message }
  }

  const baris = (Array.isArray(hasil) ? hasil[0] : hasil) as
    | { dokumen_id: string; nomor: string; urut: number; tahun_dokumen: number }
    | null

  if (!baris) return { ok: false, error: 'Gagal membuat nomor surat.' }

  // Status otomatis: lengkap bila semua kolom pada form terisi (tidak ada yang kosong).
  const isian = { ...payload.header, ...payload.detail }
  const { status: statusAwal } = periksaKelengkapan(config, isian)
  if (statusAwal === 'lengkap') {
    await supabase
      .from('documents')
      .update({ registration_status: 'lengkap', updated_at: new Date().toISOString() })
      .eq('id', baris.dokumen_id)
      .eq('registration_status', 'belum_lengkap')
  }

  await catatAktivitas({
    documentId: baris.dokumen_id,
    userId: user.id,
    aksi: 'tambah',
    deskripsi: `${user.email ?? 'Seseorang'} meregistrasi ${config.label} (${baris.nomor})`,
  })

  revalidatePath('/modul-a/registrasi/data')
  revalidatePath('/modul-a')
  return { ok: true, id: baris.dokumen_id, nomor: baris.nomor }
}

function splitFormData(formData: FormData) {
  const code = formData.get('kode_jenis') as string
  const config = getSkType(code)
  if (!config) throw new Error(`Jenis surat tidak dikenal: ${code}`)

  const header: Record<string, string | null> = {}
  const detail: Record<string, string | number | null> = {}

  for (const field of config.fields) {
    const raw = formData.get(field.name) as string | null
    let value: string | number | null = raw && raw.length > 0 ? raw : null
    if (field.type === 'number' && value !== null) value = Number(value)

    if (field.table === 'header') header[field.name] = value as string | null
    else detail[field.name] = value
  }

  // Satu nomor saja (No. Surat); samakan ke kolom warisan nomor_register
  header.nomor_register = header.nomor ?? null

  return { code, config, header, detail }
}

export async function registrasiSurat(formData: FormData) {
  const { code, header, detail } = splitFormData(formData)
  const hasil = await simpanRegistrasiSurat({ code, header, detail })

  if (!hasil.ok) {
    redirect(`/modul-a/registrasi/baru?message=${encodeURIComponent(hasil.error)}`)
  }

  redirect('/modul-a/registrasi/data')
}

export async function updateDokumen(id: string, formData: FormData) {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  const { config, header, detail } = splitFormData(formData)
  // Nomor surat dibuat otomatis dan tidak boleh diubah dari form edit.
  const headerAman = { ...header }
  delete headerAman.nomor
  delete headerAman.nomor_register

  const { error } = await supabase
    .from('documents')
    .update({ ...headerAman, updated_at: new Date().toISOString() })
    .eq('id', id)

  if (error) {
    redirect(
      `/modul-a/registrasi/data/${id}?message=${encodeURIComponent(error.message)}`
    )
  }

  const { error: detailError } = await supabase
    .from(config.detailTable)
    .upsert({ ...detail, document_id: id }, { onConflict: 'document_id' })

  if (detailError) {
    redirect(
      `/modul-a/registrasi/data/${id}?message=${encodeURIComponent(detailError.message)}`
    )
  }

  await catatAktivitas({
    documentId: id,
    userId: user?.id ?? null,
    aksi: 'ubah',
    deskripsi: `${user?.email ?? 'Seseorang'} mengubah data ${config.label}`,
  })

  revalidatePath('/modul-a/registrasi/data')
  redirect('/modul-a/registrasi/data')
}

export type HasilHapusData = { ok: boolean; pesan: string }

/**
 * Hapus surat beserta rinciannya (semua akun yang login: admin dan staf). Alasan penghapusan wajib
 * diisi. Setelah surat terhapus, jejak penghapusan (pelaku, data, alasan,
 * waktu) dicatat permanen di tabel log_hapus agar diketahui semua akun.
 */
export async function hapusDokumen(formData: FormData): Promise<HasilHapusData> {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return { ok: false, pesan: 'Sesi berakhir. Silakan login kembali.' }

  const id = String(formData.get('id') ?? '').trim()
  const detailTableInput = String(formData.get('detail_table') ?? '').trim()
  const alasan = String(formData.get('alasan') ?? '').trim()

  if (!id) return { ok: false, pesan: 'ID surat tidak valid.' }
  if (alasan.length < 5) {
    return { ok: false, pesan: 'Alasan penghapusan wajib diisi (minimal 5 karakter).' }
  }

  // Semua akun yang sudah login (admin dan staf) boleh menghapus data surat.

  // Ambil data surat lengkap dulu untuk disimpan sebagai jejak di log hapus.
  const { data: docData, error: galatDoc } = await supabase
    .from('documents')
    .select('*, document_types (name, code)')
    .eq('id', id)
    .maybeSingle()
  if (galatDoc) return { ok: false, pesan: `Gagal membaca data surat: ${galatDoc.message}` }
  if (!docData) return { ok: false, pesan: 'Surat tidak ditemukan. Mungkin sudah dihapus.' }

  const doc = docData as unknown as {
    id: string
    nomor: string | null
    nomor_register: string | null
    tanggal: string | null
    registration_status: string
    document_types: { name: string; code: string } | null
  }
  const config = getSkType(doc.document_types?.code ?? '')
  const detailTable = detailTableInput || config?.detailTable || ''

  // Salinan baris dokumen tanpa relasi embed agar bisa dimasukkan ulang saat dipulihkan.
  const { document_types: _jenisEmbed, ...dokumenSnapshot } = docData as unknown as Record<string, unknown>
  void _jenisEmbed

  let detail: Record<string, unknown> | null = null
  if (detailTable) {
    const { data: detailData } = await supabase
      .from(detailTable)
      .select('*')
      .eq('document_id', id)
      .maybeSingle()
    detail = (detailData as Record<string, unknown> | null) ?? null
  }

  const teksDetail = (kolom?: string) => {
    if (!kolom || !detail) return null
    const nilai = detail[kolom]
    if (nilai === null || nilai === undefined) return null
    const teks = String(nilai).trim()
    return teks === '' ? null : teks
  }
  const namaPemohon = teksDetail(config?.namaColumn)
  const nikPemohon = teksDetail(config?.nikColumn)
  const nomorSurat = doc.nomor ?? doc.nomor_register ?? null
  const jenisNama = doc.document_types?.name ?? 'Surat'

  const judul =
    `${jenisNama}` +
    (nomorSurat ? ` No. ${nomorSurat}` : '') +
    (namaPemohon ? ` a.n. ${namaPemohon}` : '')

  // T-8.4 (Modul B): kumpulkan path berkas digital dulu agar objek di bucket
  // privat tidak tertinggal setelah dokumen dihapus.
  const { data: dataBerkas, error: galatBerkas } = await supabase
    .from('document_files')
    .select('*')
    .eq('document_id', id)

  if (galatBerkas) {
    console.error('Gagal mengambil berkas dokumen:', galatBerkas.message)
  }

  const pathBerkas = Array.from(
    new Set(
      (dataBerkas ?? [])
        .map((berkas) => berkas.storage_path)
        .filter((path): path is string => Boolean(path))
    )
  )

  const { data: logSurat } = await supabase
    .from('document_logs')
    .select('*')
    .eq('document_id', id)

  // Hapus log & detail dulu supaya tidak kena constraint FK, baru header.
  await supabase.from('document_logs').delete().eq('document_id', id)
  if (detailTable) await supabase.from(detailTable).delete().eq('document_id', id)

  const { data: terhapus, error } = await supabase
    .from('documents')
    .delete()
    .eq('id', id)
    .select('id')

  if (error) {
    console.error('Gagal menghapus dokumen:', error.message)
    return { ok: false, pesan: `Gagal menghapus surat: ${error.message}` }
  }
  if (!terhapus || terhapus.length === 0) {
    return {
      ok: false,
      pesan: 'Surat tidak dapat dihapus. Pastikan akun Anda terdaftar di profil aplikasi.',
    }
  }

  if (pathBerkas.length > 0) {
    // Baru hapus objek setelah baris dokumen benar-benar terhapus.
    const { error: galatStorage } = await supabase.storage
      .from('arsip-dokumen')
      .remove(pathBerkas)

    if (galatStorage) {
      console.error(
        'Gagal menghapus berkas dokumen dari storage:',
        galatStorage.message
      )
    }
  }

  const log = await catatLogHapus({
    jenisData: 'surat',
    dataId: id,
    judul,
    alasan,
    rincian: {
      jenis_surat: jenisNama,
      nomor_surat: nomorSurat,
      nama_pemohon: namaPemohon,
      nik_pemohon: nikPemohon,
      tanggal_registrasi: doc.tanggal,
      status_registrasi: doc.registration_status,
      jumlah_berkas_dihapus: pathBerkas.length,
    },
    dataLengkap: {
      dokumen: dokumenSnapshot,
      detail_table: detailTable || null,
      detail,
      log_surat: logSurat ?? [],
      berkas: dataBerkas ?? [],
    },
  })

  revalidatePath('/modul-a/registrasi/data')
  revalidatePath('/modul-a')

  if (!log.ok) {
    return { ok: true, pesan: pesanLogHapusGagal(log.galat) }
  }
  return { ok: true, pesan: 'Surat beserta rinciannya dihapus permanen. Riwayat penghapusan tercatat.' }
}

export async function tandaiLengkap(formData: FormData) {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  const id = formData.get('id') as string

  const { error } = await supabase
    .from('documents')
    .update({ registration_status: 'lengkap', updated_at: new Date().toISOString() })
    .eq('id', id)
    .eq('registration_status', 'belum_lengkap')

  if (!error) {
    await catatAktivitas({
      documentId: id,
      userId: user?.id ?? null,
      aksi: 'ubah',
      deskripsi: `${user?.email ?? 'Seseorang'} menandai data lengkap`,
    })
  }

  revalidatePath('/modul-a/registrasi/data')
}

export async function tandaiTerverifikasi(formData: FormData) {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  const id = formData.get('id') as string

  const { error } = await supabase
    .from('documents')
    .update({ registration_status: 'terverifikasi', updated_at: new Date().toISOString() })
    .eq('id', id)
    .eq('registration_status', 'lengkap')

  if (!error) {
    await catatAktivitas({
      documentId: id,
      userId: user?.id ?? null,
      aksi: 'ubah',
      deskripsi: `${user?.email ?? 'Seseorang'} memverifikasi data, siap diteruskan ke Modul B`,
    })
  }

  revalidatePath('/modul-a/registrasi/data')
}
