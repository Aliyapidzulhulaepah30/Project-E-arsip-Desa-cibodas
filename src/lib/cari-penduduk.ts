// Isi otomatis seluruh kolom Data Penduduk ke formulir surat saat nama diketik.
import type { FieldConfig } from '@/lib/sk-types'
import { createClient } from '@/utils/supabase/client'
import { PETA_KOLOM_PENDUDUK, type KolomPenduduk } from '@/lib/penduduk-kolom'
import { alamatLengkap } from '@/lib/surat-format'

export type PendudukCocok = {
  nama: string
  nik: string
  no_kk: string | null
  tempat_lahir: string | null
  tanggal_lahir: string | null
  jenis_kelamin: string | null
  agama: string | null
  status_perkawinan: string | null
  pekerjaan: string | null
  kewarganegaraan: string | null
  alamat: string | null
  rt: string | null
  rw: string | null
  hubungan_keluarga: string | null
}

/** Nama field "Nama" pada tiap jenis surat. */
const FIELD_NAMA = ['nama', 'nama_pemohon', 'nama_almarhum']

export function isFieldNama(fieldName: string): boolean {
  return FIELD_NAMA.includes(fieldName)
}

export function punyaField(fields: FieldConfig[], name: string): boolean {
  return fields.some((f) => f.name === name)
}

/**
 * Cari semua warga dengan nama yang sama (tidak peka huruf besar/kecil).
 * Bisa lebih dari satu bila ada nama kembar dengan NIK berbeda.
 */
export async function cariPendudukByNama(nama: string): Promise<PendudukCocok[]> {
  const teks = nama.trim().replace(/\s+/g, ' ')
  if (teks.length < 3) return []

  const supabase = createClient()
  const { data, error } = await supabase
    .from('penduduk')
    .select(
      'nama, nik, no_kk, tempat_lahir, tanggal_lahir, jenis_kelamin, agama, status_perkawinan, pekerjaan, kewarganegaraan, alamat, rt, rw, hubungan_keluarga'
    )
    .ilike('nama', teks)
    .order('nik', { ascending: true })
    .limit(8)

  if (error || !data || data.length === 0) return []
  return data as PendudukCocok[]
}

/** Susun isian formulir dari data penduduk untuk field yang ada di jenis surat. */
export function isianDariPenduduk(
  fields: FieldConfig[],
  penduduk: PendudukCocok
): Record<string, string> {
  const hasil: Record<string, string> = {}
  for (const field of fields) {
    const kolom: KolomPenduduk | undefined = PETA_KOLOM_PENDUDUK[field.name]
    if (!kolom) continue
    const mentah = penduduk[kolom]
    if (mentah === null || mentah === undefined || mentah === '') continue

    let teks = String(mentah)
    // Alamat diisi lengkap: kampung, RT/RW, desa, kecamatan, kabupaten.
    if (kolom === 'alamat') teks = alamatLengkap(teks, penduduk.rt, penduduk.rw) || teks
    if (field.type === 'date') teks = teks.slice(0, 10)
    if (field.type === 'select') {
      // Hanya isi pilihan yang dikenal agar dropdown tidak tampil kosong.
      const opsi = field.options?.find(
        (o) =>
          o.value.toLowerCase() === teks.toLowerCase() ||
          o.label.toLowerCase() === teks.toLowerCase()
      )
      if (!opsi) continue
      teks = opsi.value
    }
    hasil[field.name] = teks
  }
  return hasil
}
