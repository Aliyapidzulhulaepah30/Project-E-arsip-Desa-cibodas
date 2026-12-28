'use server'

import { redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'
import { createClient } from '@/utils/supabase/server'
import { catatAktivitas } from '@/lib/log-aktivitas'
import { getSkType } from '@/lib/sk-types'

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
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  const { code, config, header, detail } = splitFormData(formData)

  const { data: docType, error: docTypeError } = await supabase
    .from('document_types')
    .select('id')
    .eq('code', code)
    .single()

  if (docTypeError || !docType) {
    redirect(
      `/modul-a/registrasi/baru?message=${encodeURIComponent(`Jenis surat "${code}" tidak ditemukan di tabel document_types. Cek lagi kolom "code"-nya dengan tim Modul B.`)}`
    )
  }

  const { data: doc, error: docError } = await supabase
    .from('documents')
    .insert({ ...header, document_type_id: docType.id, created_by: user?.id ?? null })
    .select('id, nomor_register')
    .single()

  if (docError || !doc) {
    redirect(
      `/modul-a/registrasi/baru?message=${encodeURIComponent(docError?.message ?? 'Gagal menyimpan')}`
    )
  }

  const { error: detailError } = await supabase
    .from(config.detailTable)
    .insert({ ...detail, document_id: doc.id })

  if (detailError) {
    await supabase.from('documents').delete().eq('id', doc.id)
    redirect(
      `/modul-a/registrasi/baru?message=${encodeURIComponent(detailError.message)}`
    )
  }

  await catatAktivitas({
    documentId: doc.id,
    userId: user?.id ?? null,
    aksi: 'tambah',
    deskripsi: `${user?.email ?? 'Seseorang'} meregistrasi ${config.label} (${doc.nomor_register ?? '-'})`,
  })

  revalidatePath('/modul-a/registrasi/data')
  revalidatePath('/modul-a')
  redirect('/modul-a/registrasi/data')
}

export async function updateDokumen(id: string, formData: FormData) {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  const { config, header, detail } = splitFormData(formData)

  const { error } = await supabase
    .from('documents')
    .update({ ...header, updated_at: new Date().toISOString() })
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
