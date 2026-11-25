'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/utils/supabase/server'
import { buatBarisSekatTahun } from '@/lib/lokasi'

export type HasilBuatMapTahun = {
  ok: boolean
  /** Jumlah baris yang benar-benar baru dibuat (0 bila semuanya sudah ada). */
  dibuat: number
  pesan: string
}

/**
 * Buat 24 sekat (12 surat masuk + 12 surat keluar) untuk satu tahun.
 * Idempoten: sekat yang kodenya sudah ada dilewati, jadi run kedua tidak
 * menambah baris. Hanya pengguna login yang boleh memanggil.
 */
export async function buatMapTahun(tahun: number): Promise<HasilBuatMapTahun> {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    return { ok: false, dibuat: 0, pesan: 'Anda harus login untuk membuat map tahun baru.' }
  }

  if (!Number.isInteger(tahun) || tahun < 2000 || tahun > 2100) {
    return { ok: false, dibuat: 0, pesan: 'Tahun harus bilangan bulat antara 2000 dan 2100.' }
  }

  // Bangun 24 baris di memori, lalu serahkan ke upsert (onConflict kode).
  const baris = buatBarisSekatTahun(tahun)

  const { data, error } = await supabase
    .from('locations')
    .upsert(baris, { onConflict: 'kode', ignoreDuplicates: true })
    .select('id')

  if (error) {
    console.error('Gagal membuat map tahun:', error.message)
    return {
      ok: false,
      dibuat: 0,
      pesan: `Gagal membuat map tahun ${tahun}: ${error.message}`,
    }
  }

  // Dengan ignoreDuplicates, hanya baris yang benar-benar di-insert yang kembali.
  const dibuat = data?.length ?? 0

  revalidatePath('/modul-b/lokasi')
  revalidatePath('/modul-b/lokasi/cetak')

  return {
    ok: true,
    dibuat,
    pesan:
      dibuat > 0
        ? `${dibuat} sekat baru dibuat untuk tahun ${tahun}.`
        : `Semua 24 sekat tahun ${tahun} sudah ada, tidak ada yang dibuat ulang.`,
  }
}

export type PerubahanLokasi = {
  lemari: string | null
  catatan: string | null
  is_active: boolean
}

export type HasilUbahLokasi = {
  ok: boolean
  pesan: string
}

const MAKS_LEMARI = 100
const MAKS_CATATAN = 500

/** Buang spasi di ujung; teks kosong disimpan sebagai NULL. */
function teksBersih(nilai: string | null | undefined): string | null {
  const teks = (nilai ?? '').trim()
  return teks.length > 0 ? teks : null
}

/**
 * Ubah lemari, catatan, dan status aktif satu sekat. Kode, jenis map, tahun,
 * dan bulan sengaja tidak bisa diubah karena menjadi identitas sekat/barcode.
 */
export async function ubahLokasi(
  id: string,
  perubahan: PerubahanLokasi
): Promise<HasilUbahLokasi> {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    return { ok: false, pesan: 'Anda harus login untuk mengubah sekat.' }
  }

  if (!id) {
    return { ok: false, pesan: 'Sekat yang ingin diubah tidak dikenal.' }
  }

  const lemari = teksBersih(perubahan.lemari)
  const catatan = teksBersih(perubahan.catatan)

  if (lemari && lemari.length > MAKS_LEMARI) {
    return { ok: false, pesan: `Nama lemari maksimal ${MAKS_LEMARI} karakter.` }
  }

  if (catatan && catatan.length > MAKS_CATATAN) {
    return { ok: false, pesan: `Catatan maksimal ${MAKS_CATATAN} karakter.` }
  }

  const { data, error } = await supabase
    .from('locations')
    .update({ lemari, catatan, is_active: perubahan.is_active })
    .eq('id', id)
    .select('id')
    .maybeSingle()

  if (error) {
    console.error('Gagal mengubah sekat:', error.message)
    return { ok: false, pesan: `Gagal menyimpan perubahan sekat: ${error.message}` }
  }

  if (!data) {
    return { ok: false, pesan: 'Sekat tidak ditemukan. Mungkin sudah dihapus.' }
  }

  revalidatePath('/modul-b/lokasi')
  revalidatePath(`/modul-b/lokasi/${id}`)

  return {
    ok: true,
    pesan: perubahan.is_active
      ? 'Perubahan sekat tersimpan.'
      : 'Perubahan sekat tersimpan. Sekat nonaktif tidak ditawarkan saat mengarsipkan surat.',
  }
}
