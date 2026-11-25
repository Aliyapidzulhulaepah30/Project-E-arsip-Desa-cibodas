// Tipe data yang mencerminkan skema ASLI di Supabase (dibuat tim Modul B),
// bukan skema hasil rancangan sebelumnya. Kalau skema berubah, sesuaikan lagi.

export type RegistrationStatus = 'belum_lengkap' | 'lengkap' | 'terverifikasi'
export type ArchiveStatus = 'tersedia' | 'dipinjam' | 'hilang' // milik Modul B, hanya ditampilkan

export type DocumentRow = {
  id: string
  document_type_id: number
  nomor: string | null
  nomor_register: string | null
  tanggal: string | null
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
