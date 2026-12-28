// Penanganan penolakan nomor register ganda (index unik documents_no_register_unik)
export const JUDUL_NOMOR_GANDA = 'Nomor register sudah digunakan'
export const PESAN_NOMOR_GANDA =
  'Nomor register ini sudah dipakai pada jenis surat yang sama. Silakan gunakan nomor lain.'

export function isNomorGanda(error: { code?: string; message?: string } | null) {
  return error?.code === '23505' && (error.message ?? '').includes('documents_no_register_unik')
}

// Gulir ke kolom Nomor Register lalu letakkan kursor di sana
export function arahkanKeNomor() {
  const el = document.getElementById('field-nomor_register')
  el?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  el?.focus({ preventScroll: true })
}