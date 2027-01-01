'use server'

import { redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'
import { createClient } from '@/utils/supabase/server'
import { catatAktivitas } from '@/lib/log-aktivitas'
import { formatNomorSurat, getSkType } from '@/lib/sk-types'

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

export async function hapusDokumen(formData: FormData) {
  const supabase = await createClient()
  const id = formData.get('id') as string
  const detailTable = formData.get('detail_table') as string

  // T-8.4 (Modul B): kumpulkan path berkas digital dulu agar objek di bucket
  // privat tidak tertinggal setelah dokumen dihapus.
  const { data: dataBerkas, error: galatBerkas } = await supabase
    .from('document_files')
    .select('storage_path')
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

  // Hapus log & detail dulu supaya tidak kena constraint FK, baru header.
  await supabase.from('document_logs').delete().eq('document_id', id)
  if (detailTable) await supabase.from(detailTable).delete().eq('document_id', id)

  const { error } = await supabase.from('documents').delete().eq('id', id)
  if (error) {
    console.error('Gagal menghapus dokumen:', error.message)
  } else if (pathBerkas.length > 0) {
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

  revalidatePath('/modul-a/registrasi/data')
  revalidatePath('/modul-a')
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
