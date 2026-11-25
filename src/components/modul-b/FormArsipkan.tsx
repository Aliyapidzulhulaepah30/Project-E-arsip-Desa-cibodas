'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { AlertCircle, Archive, RefreshCw } from 'lucide-react'
import LokasiPicker from '@/components/modul-b/LokasiPicker'
import UploadBerkas from '@/components/modul-b/UploadBerkas'
import { arsipkanDokumen, catatBerkas } from '@/app/modul-b/arsip/actions'
import type { Lokasi } from '@/types/database'

/**
 * Form arsipkan satu surat: pilih sekat lewat `LokasiPicker`, lalu simpan.
 * Aturan bisnis (status terverifikasi, sekat aktif, surat belum punya lokasi)
 * ditegakkan oleh server action `arsipkanDokumen`, bukan di sini.
 */
export default function FormArsipkan({ documentId }: { documentId: string }) {
  const router = useRouter()
  const [lokasi, setLokasi] = useState<Lokasi | null>(null)
  const [galat, setGalat] = useState<string | null>(null)
  const [pending, mulaiTransisi] = useTransition()

  function simpan() {
    if (!lokasi || pending) return

    setGalat(null)
    mulaiTransisi(async () => {
      try {
        const hasil = await arsipkanDokumen(documentId, lokasi.id)

        if (!hasil.ok) {
          setGalat(hasil.pesan)
          return
        }

        // Kembali ke antrean dengan pesan sukses, sesuai pola Modul 1.
        router.push(`/modul-b/arsipkan?message=${encodeURIComponent(hasil.pesan)}`)
        router.refresh()
      } catch (err) {
        console.error('Gagal mengarsipkan surat:', err)
        setGalat('Gagal menghubungi server. Periksa koneksi lalu coba lagi.')
      }
    })
  }

  return (
    <div className="space-y-4">
      <LokasiPicker disabled={pending} onChange={setLokasi} />

      <div className="space-y-2 border-t border-slate-100 pt-4">
        <div>
          <p className="text-xs font-semibold text-slate-700">Berkas digital (opsional)</p>
          <p className="text-[11px] text-slate-500">
            Unggah hasil scan surat sekarang atau nanti dari halaman detail arsip. Berkas
            pertama otomatis menjadi berkas utama.
          </p>
        </div>
        <UploadBerkas documentId={documentId} onTercatat={catatBerkas} disabled={pending} />
      </div>

      {galat && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700"
        >
          <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
          <span>{galat}</span>
        </div>
      )}

      <div className="flex items-center justify-end border-t border-slate-100 pt-4">
        <button
          type="button"
          onClick={simpan}
          disabled={!lokasi || pending}
          className="inline-flex items-center gap-2 px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-semibold shadow-sm transition-all disabled:cursor-not-allowed disabled:opacity-70"
        >
          {pending ? (
            <RefreshCw className="w-4 h-4 animate-spin" />
          ) : (
            <Archive className="w-4 h-4" />
          )}
          {pending ? 'Menyimpan...' : 'Simpan & arsipkan'}
        </button>
      </div>
    </div>
  )
}
