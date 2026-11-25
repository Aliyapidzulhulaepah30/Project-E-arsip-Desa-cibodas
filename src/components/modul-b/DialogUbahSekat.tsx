'use client'

import { useState, useTransition } from 'react'
import { AlertCircle, CheckCircle2, RefreshCw, Save, X } from 'lucide-react'
import { labelLokasi } from '@/lib/lokasi'
import type { Lokasi } from '@/types/database'
import { ubahLokasi } from '@/app/modul-b/lokasi/actions'

/** Kolom sekat yang boleh diubah. Kode/jenis/tahun/bulan hanya ditampilkan. */
export type SekatDiubah = Pick<
  Lokasi,
  'id' | 'kode' | 'jenis_map' | 'tahun' | 'bulan' | 'lemari' | 'catatan' | 'is_active'
>

export default function DialogUbahSekat({
  sekat,
  onTutup,
  onTersimpan,
}: {
  sekat: SekatDiubah
  onTutup: () => void
  /** Dipanggil setelah perubahan tersimpan, supaya daftar sekat dimuat ulang. */
  onTersimpan?: () => void
}) {
  const [lemari, setLemari] = useState(sekat.lemari ?? '')
  const [catatan, setCatatan] = useState(sekat.catatan ?? '')
  const [isAktif, setIsAktif] = useState(sekat.is_active)
  const [pesan, setPesan] = useState<{ ok: boolean; teks: string } | null>(null)
  const [pending, mulaiTransisi] = useTransition()

  function tutup() {
    if (pending) return
    onTutup()
  }

  function simpan() {
    mulaiTransisi(async () => {
      try {
        const hasil = await ubahLokasi(sekat.id, {
          lemari,
          catatan,
          is_active: isAktif,
        })
        setPesan({ ok: hasil.ok, teks: hasil.pesan })
        if (hasil.ok) onTersimpan?.()
      } catch (err) {
        console.error('Gagal mengubah sekat:', err)
        setPesan({
          ok: false,
          teks: 'Gagal menghubungi server. Periksa koneksi lalu coba lagi.',
        })
      }
    })
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="judul-dialog-ubah-sekat"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4"
    >
      <div className="w-full max-w-md bg-white border border-slate-200 rounded-xl shadow-xl">
        <div className="flex items-start justify-between gap-3 p-5 border-b border-slate-100">
          <h2 id="judul-dialog-ubah-sekat" className="text-base font-bold text-slate-900">
            Ubah sekat
          </h2>
          <button
            type="button"
            onClick={tutup}
            disabled={pending}
            aria-label="Tutup"
            className="p-1 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded transition-colors disabled:cursor-not-allowed"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div className="rounded-lg bg-slate-50 border border-slate-200 px-3 py-2.5">
            <p className="text-xs text-slate-700">{labelLokasi(sekat)}</p>
            <p className="font-mono font-bold text-sm text-emerald-700 mt-0.5">{sekat.kode}</p>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="lemari-sekat" className="block text-xs font-semibold text-slate-700">
              Lemari / rak
            </label>
            <input
              id="lemari-sekat"
              type="text"
              value={lemari}
              onChange={(e) => setLemari(e.target.value)}
              disabled={pending}
              maxLength={100}
              placeholder="Lemari A / Rak 2"
              className="w-full px-3 py-2.5 bg-white border border-slate-200 rounded-lg text-sm text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-600 disabled:bg-slate-50"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="catatan-sekat" className="block text-xs font-semibold text-slate-700">
              Catatan
            </label>
            <textarea
              id="catatan-sekat"
              value={catatan}
              onChange={(e) => setCatatan(e.target.value)}
              disabled={pending}
              maxLength={500}
              rows={3}
              placeholder="Catatan tambahan tentang sekat ini (opsional)"
              className="w-full px-3 py-2.5 bg-white border border-slate-200 rounded-lg text-sm text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-600 disabled:bg-slate-50"
            />
          </div>

          <label
            htmlFor="aktif-sekat"
            className="flex items-start gap-2.5 rounded-lg border border-slate-200 px-3 py-2.5 cursor-pointer"
          >
            <input
              id="aktif-sekat"
              type="checkbox"
              checked={isAktif}
              onChange={(e) => setIsAktif(e.target.checked)}
              disabled={pending}
              className="mt-0.5 h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-600"
            />
            <span>
              <span className="block text-xs font-semibold text-slate-700">Sekat aktif</span>
              <span className="block text-xs text-slate-500">
                Sekat nonaktif tidak ditawarkan saat mengarsipkan surat.
              </span>
            </span>
          </label>

          <p className="text-[11px] text-slate-500">
            Kode, map, tahun, dan bulan tidak bisa diubah karena menjadi identitas barcode sekat.
          </p>

          {pesan && (
            <div
              role="status"
              className={`flex items-start gap-2 rounded-lg border px-3 py-2.5 text-xs ${
                pesan.ok
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  : 'bg-red-50 text-red-700 border-red-200'
              }`}
            >
              {pesan.ok ? (
                <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0" />
              ) : (
                <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
              )}
              <span>{pesan.teks}</span>
            </div>
          )}
        </div>

        <div className="flex items-center justify-end gap-2 p-5 border-t border-slate-100">
          <button
            type="button"
            onClick={tutup}
            disabled={pending}
            className="px-4 py-2.5 rounded-lg text-xs font-semibold text-slate-600 hover:bg-slate-100 transition-colors disabled:cursor-not-allowed"
          >
            Tutup
          </button>
          <button
            type="button"
            onClick={simpan}
            disabled={pending}
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-semibold shadow-sm transition-all disabled:cursor-not-allowed disabled:opacity-70"
          >
            {pending ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            {pending ? 'Menyimpan...' : 'Simpan'}
          </button>
        </div>
      </div>
    </div>
  )
}
