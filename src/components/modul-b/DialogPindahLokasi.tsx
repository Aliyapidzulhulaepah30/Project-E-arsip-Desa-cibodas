'use client'

import { useState, useTransition } from 'react'
import { AlertCircle, ArrowRightLeft, CheckCircle2, RefreshCw, X } from 'lucide-react'
import LokasiPicker from '@/components/modul-b/LokasiPicker'
import { labelLokasi } from '@/lib/lokasi'
import { pindahLokasi } from '@/app/modul-b/arsip/actions'
import type { LokasiArsip } from '@/lib/arsip-queries'
import type { ArchiveStatus, Lokasi } from '@/types/database'

/**
 * Dialog pindah lokasi satu surat. Alasan wajib diisi; server action
 * `pindahLokasi` tetap menolak bila status surat `dipinjam`/`hilang` atau
 * sekat tujuan tidak sah. Dipasang di halaman detail arsip (T-8.1).
 */
export default function DialogPindahLokasi({
  documentId,
  nomorRegister,
  lokasiSaatIni,
  status,
  onTutup,
  onBerhasil,
}: {
  documentId: string
  nomorRegister: string | null
  lokasiSaatIni: LokasiArsip | null
  status: ArchiveStatus
  onTutup: () => void
  /** Dipanggil setelah pemindahan berhasil, dengan pesan dari server. */
  onBerhasil?: (pesan: string) => void
}) {
  const [lokasiBaru, setLokasiBaru] = useState<Lokasi | null>(null)
  const [alasan, setAlasan] = useState('')
  const [pesan, setPesan] = useState<{ ok: boolean; teks: string } | null>(null)
  const [selesai, setSelesai] = useState(false)
  const [pending, mulaiTransisi] = useTransition()

  const terkunci = status !== 'tersedia'
  const samaDenganSaatIni = Boolean(lokasiBaru && lokasiSaatIni?.id === lokasiBaru.id)
  const bisaSimpan =
    !terkunci &&
    Boolean(lokasiSaatIni) &&
    Boolean(lokasiBaru) &&
    !samaDenganSaatIni &&
    alasan.trim().length > 0 &&
    !pending &&
    !selesai

  function tutup() {
    if (pending) return
    onTutup()
  }

  function simpan() {
    if (!bisaSimpan || !lokasiBaru) return

    setPesan(null)
    mulaiTransisi(async () => {
      try {
        const hasil = await pindahLokasi(documentId, lokasiBaru.id, alasan)
        setPesan({ ok: hasil.ok, teks: hasil.pesan })

        if (hasil.ok) {
          setSelesai(true)
          onBerhasil?.(hasil.pesan)
        }
      } catch (err) {
        console.error('Gagal memindahkan surat:', err)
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
      aria-labelledby="judul-dialog-pindah-lokasi"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4"
    >
      <div className="w-full max-w-lg max-h-[90vh] overflow-y-auto bg-white border border-slate-200 rounded-xl shadow-xl">
        <div className="flex items-start justify-between gap-3 p-5 border-b border-slate-100">
          <div>
            <h2 id="judul-dialog-pindah-lokasi" className="text-base font-bold text-slate-900">
              Pindah lokasi surat
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Pilih sekat tujuan dan tulis alasan pemindahan.
            </p>
          </div>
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
            <p className="text-xs text-slate-500">
              No. Register{' '}
              <span className="font-mono font-bold text-emerald-700">
                {nomorRegister || '-'}
              </span>
            </p>
            <p className="mt-1 text-xs text-slate-700">
              {lokasiSaatIni ? (
                <>
                  Lokasi saat ini:{' '}
                  <span className="font-semibold">{labelLokasi(lokasiSaatIni)}</span>{' '}
                  <span className="font-mono font-bold text-emerald-700">
                    {lokasiSaatIni.kode}
                  </span>
                </>
              ) : (
                'Surat belum punya lokasi arsip.'
              )}
            </p>
          </div>

          {terkunci ? (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-800"
            >
              <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
              <span>
                Surat berstatus <strong>{status}</strong> sehingga tidak bisa dipindah.
                Kembalikan dulu ke status tersedia.
              </span>
            </div>
          ) : !lokasiSaatIni ? (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-800"
            >
              <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
              <span>Surat belum diarsipkan. Arsipkan dulu sebelum memindahkannya.</span>
            </div>
          ) : (
            <>
              <LokasiPicker
                disabled={pending || selesai}
                onChange={setLokasiBaru}
              />

              {samaDenganSaatIni && (
                <p className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2.5 text-xs text-amber-800">
                  <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
                  Sekat tujuan masih sama dengan lokasi saat ini.
                </p>
              )}

              <div className="space-y-1.5">
                <label
                  htmlFor="alasan-pindah"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Alasan pemindahan <span className="text-red-600">*</span>
                </label>
                <textarea
                  id="alasan-pindah"
                  value={alasan}
                  onChange={(e) => setAlasan(e.target.value)}
                  disabled={pending || selesai}
                  maxLength={500}
                  rows={3}
                  required
                  placeholder="Contoh: salah taruh sekat saat pengarsipan"
                  className="w-full px-3 py-2.5 bg-white border border-slate-200 rounded-lg text-sm text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-600 disabled:bg-slate-50"
                />
                <p className="text-[11px] text-slate-500">
                  Alasan disimpan di riwayat surat bersama kode sekat lama dan baru.
                </p>
              </div>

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
            </>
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
          {!terkunci && lokasiSaatIni && (
            <button
              type="button"
              onClick={simpan}
              disabled={!bisaSimpan}
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-semibold shadow-sm transition-all disabled:cursor-not-allowed disabled:opacity-70"
            >
              {pending ? (
                <RefreshCw className="w-4 h-4 animate-spin" />
              ) : (
                <ArrowRightLeft className="w-4 h-4" />
              )}
              {pending ? 'Memindahkan...' : 'Pindahkan'}
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
