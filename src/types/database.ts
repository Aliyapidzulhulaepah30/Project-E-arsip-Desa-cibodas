// Tipe data yang mencerminkan skema ASLI di Supabase (dibuat tim Modul B),
// bukan skema hasil rancangan sebelumnya. Kalau skema berubah, sesuaikan lagi.
// Tipe milik Modul 2 (pengarsipan): `locations` dan `document_files` dibuat oleh
// `supabase/modul-b.sql`, jadi tipenya ada di bawah setelah tipe Modul 1.

export type RegistrationStatus = 'belum_lengkap' | 'lengkap' | 'terverifikasi'
export type ArchiveStatus = 'tersedia' | 'dipinjam' | 'hilang' // milik Modul B, hanya ditampilkan

export type DocumentRow = {
  id: string
  document_type_id: number
  nomor: string | null
  nomor_register: string | null
  nomor_urut_global: number | null
  tahun: number | null
  tanggal: string | null
  penandatangan_jabatan?: string | null
  penandatangan_nama?: string | null
  penandatangan_nipd?: string | null
  status: ArchiveStatus
  registration_status: RegistrationStatus
  lokasi_id: string | null
  file_url: string | null
  qr_code: string | null
  created_by: string | null
  created_at: string
  updated_at: string
}

export type DocumentType = {
  id: number
  code: string
  name: string
  description: string | null
  created_at: string
}

export type DocumentLogAction = 'tambah' | 'ubah' | 'pindah' | 'pinjam' | 'kembali' | 'arsip'

export type DocumentLog = {
  id: string
  document_id: string
  action: DocumentLogAction
  description: string | null
  performed_by: string | null
  created_at: string
}

// --- Modul 2: Pengarsipan ----------------------------------------------------

export type JenisMap = 'masuk' | 'keluar'

export type Lokasi = {
  id: string
  kode: string            // 'MSK-2026-03'
  jenis_map: JenisMap
  tahun: number
  bulan: number           // 1..12
  lemari: string | null
  catatan: string | null
  is_active: boolean
  created_at: string
  updated_at: string
}

export type DocumentFile = {
  id: string
  document_id: string
  storage_path: string
  file_name: string
  mime_type: string | null
  size_bytes: number | null
  is_primary: boolean
  uploaded_by: string | null
  created_at: string
}

// --- Master data penduduk (Modul A) -----------------------------------------

export type Penduduk = {
  id: string
  nik: string
  nama: string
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
  created_at: string
  updated_at: string
}
