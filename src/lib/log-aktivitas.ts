import { createClient } from '@/utils/supabase/server'
import type { DocumentLogAction } from '@/types/database'

/**
 * Mencatat satu baris ke tabel document_logs (dipakai bersama Modul A & B).
 * Modul A hanya pernah memakai action 'tambah' atau 'ubah'.
 */
export async function catatAktivitas({
  documentId,
  userId,
  aksi,
  deskripsi,
}: {
  documentId: string
  userId: string | null
  aksi: DocumentLogAction
  deskripsi: string
}) {
  const supabase = await createClient()

  const { error } = await supabase.from('document_logs').insert({
    document_id: documentId,
    action: aksi,
    description: deskripsi,
    performed_by: userId,
  })

  if (error) {
    console.error('Gagal mencatat aktivitas:', error.message)
  }
}
