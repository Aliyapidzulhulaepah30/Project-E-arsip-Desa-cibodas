// Query dan pemetaan baris arsip Modul 2. Dipakai bersama oleh halaman antrean
// (/modul-b/arsipkan), daftar arsip (/modul-b/arsip), dan scan.
//
// `documents` tidak punya kolom nama_pemohon/nik_pemohon; keduanya tinggal di
// 12 tabel detail. Karena itu select di bawah menyertakan embed semua tabel
// detail lewat `detailEmbedSelect()` dan pemetaan memakai `ambilPemohon()`.

import { ambilPemohon, detailEmbedSelect } from '@/lib/sk-types'
import type {
  ArchiveStatus,
  DocumentType,
  JenisMap,
  Lokasi,
  RegistrationStatus,
} from '@/types/database'

/** String `select` PostgREST untuk satu baris arsip lengkap. */
export const SELECT_ARSIP = `
  id,
  nomor,
  nomor_register,
  tanggal,
  status,
  registration_status,
  lokasi_id,
  file_url,
  qr_code,
  document_types ( id, code, name ),
  locations ( id, kode, jenis_map, tahun, bulan, lemari ),
  ${detailEmbedSelect()}
`

/** Bentuk ringkas lokasi yang ikut di-embed pada baris arsip. */
export type LokasiArsip = Pick<
  Lokasi,
  'id' | 'kode' | 'jenis_map' | 'tahun' | 'bulan' | 'lemari'
>

/** Baris arsip yang sudah dipetakan dan siap dipakai komponen UI. */
export type BarisArsip = {
  id: string
  nomor: string | null
  nomor_register: string | null
  tanggal: string | null
  status: ArchiveStatus
  registration_status: RegistrationStatus
  lokasi_id: string | null
  file_url: string | null
  qr_code: string | null
  /** Kode jenis surat, mis. 'sk_usaha' (dari `document_types.code`). */
  jenis_kode: string | null
  /** Nama jenis surat yang ditampilkan, dari `document_types.name`. */
  jenis_nama: string | null
  nama_pemohon: string | null
  nik_pemohon: string | null
  lokasi: LokasiArsip | null
}

/** PostgREST kadang mengembalikan relasi to-one sebagai objek, kadang array. */
function relasi<T>(nilai: unknown): T | null {
  if (Array.isArray(nilai)) return (nilai[0] as T | undefined) ?? null
  if (nilai && typeof nilai === 'object') return nilai as T
  return null
}

function teks(nilai: unknown): string | null {
  if (nilai === null || nilai === undefined) return null
  const hasil = String(nilai)
  return hasil.trim() === '' ? null : hasil
}

/** Petakan satu baris hasil `SELECT_ARSIP` menjadi `BarisArsip`. */
export function petakanBarisArsip(row: Record<string, unknown>): BarisArsip {
  const pemohon = ambilPemohon(row)
  const jenis = relasi<Pick<DocumentType, 'code' | 'name'>>(row.document_types)
  const lokasi = relasi<LokasiArsip>(row.locations)

  return {
    id: String(row.id),
    nomor: teks(row.nomor),
    nomor_register: teks(row.nomor_register),
    tanggal: teks(row.tanggal),
    status: (teks(row.status) as ArchiveStatus | null) ?? 'tersedia',
    registration_status:
      (teks(row.registration_status) as RegistrationStatus | null) ?? 'belum_lengkap',
    lokasi_id: teks(row.lokasi_id),
    file_url: teks(row.file_url),
    qr_code: teks(row.qr_code),
    jenis_kode: teks(jenis?.code),
    jenis_nama: teks(jenis?.name),
    nama_pemohon: pemohon.nama,
    nik_pemohon: pemohon.nik,
    lokasi: lokasi
      ? {
          id: String(lokasi.id),
          kode: String(lokasi.kode),
          jenis_map: lokasi.jenis_map as JenisMap,
          tahun: Number(lokasi.tahun),
          bulan: Number(lokasi.bulan),
          lemari: teks(lokasi.lemari),
        }
      : null,
  }
}

/** Petakan hasil query `SELECT_ARSIP` (termasuk `null`/kosong) menjadi array. */
export function petakanDaftarArsip(
  rows: Record<string, unknown>[] | null | undefined
): BarisArsip[] {
  return (rows ?? []).map(petakanBarisArsip)
}

/**
 * Saring daftar arsip berdasarkan teks bebas pada no. register, nomor surat,
 * nama pemohon, dan NIK. Nama & NIK ikut terbaca karena `SELECT_ARSIP` memuat
 * embed `detailEmbedSelect()` (12 tabel detail) dan `petakanDaftarArsip()`
 * mengambilnya lewat `ambilPemohon()`.
 *
 * Catatan performa: penyaringan dilakukan di klien karena nama/NIK tidak ada
 * di `documents`. Bila jumlah surat melewati ~2.000 baris, ganti dengan
 * pencarian server-side (view/RPC) — tercatat di backlog `task.md`.
 */
export function saringArsip(daftar: BarisArsip[], kataKunci: string): BarisArsip[] {
  const kata = kataKunci.trim().toLowerCase()
  if (!kata) return daftar

  return daftar.filter((surat) =>
    [surat.nomor_register, surat.nomor, surat.nama_pemohon, surat.nik_pemohon]
      .filter((nilai): nilai is string => Boolean(nilai))
      .some((nilai) => nilai.toLowerCase().includes(kata))
  )
}
