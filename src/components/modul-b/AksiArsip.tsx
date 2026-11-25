'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import {
  AlertCircle,
  AlertTriangle,
  ArrowRightLeft,
  BookOpen,
  CheckCircle2,
  RefreshCw,
  RotateCcw,
  X,
} from 'lucide-react'
import DialogPindahLokasi from '@/components/modul-b/DialogPindahLokasi'
import { kembali, pinjam, tandaiHilang } from '@/app/modul-b/arsip/actions'
import type { LokasiArsip } from '@/lib/arsip-queries'
import type { ArchiveStatus } from '@/types/database'

/**
 * Tombol aksi di halaman detail arsip (T-8.1). Pindah memakai
 * `DialogPindahLokasi`; Pinjam/Kembali memanggil server action yang menolak
 * transisi tidak sah. Setelah berhasil halaman di-refresh agar status dan
 * riwayat ikut terbarui.
 */
export default function AksiArsip({
  documentId,
  nomorRegister,
  lokasiSaatIni,
  status,
}: {
  documentId: string
  nomorRegister: string | null
  lokasiSaatIni: LokasiArsip | null
  status: ArchiveStatus
}) {
  const router = useRouter()
  const [dialog, setDialog] = useState<'pindah' | 'pinjam' | 'hilang' | null>(null)
  const [namaPeminjam, setNamaPeminjam] = useState('')
  const [catatanHilang, setCatatanHilang] = useState('')
  const [pesan, setPesan] = useState<{ ok: boolean; teks: string } | null>(null)
  const [pendingPinjam, mulaiPinjam] = useTransition()
  const [pendingKembali, mulaiKembali] = useTransition()
  const [pendingHilang, mulaiHilang] = useTransition()

  const sudahDiarsipkan = Boolean(lokasiSaatIni)
  const bisaPindah = sudahDiarsipkan && status === 'tersedia'
  const bisaPinjam = sudahDiarsipkan && status === 'tersedia'
  const bisaKembali = status === 'dipinjam'
  const bisaHilang = status !== 'hilang'
  const alasanTerkunci = !sudahDiarsipkan
    ? 'Surat belum diarsipkan.'
    : status === 'dipinjam'
      ? 'Surat sedang dipinjam.'
      : status === 'hilang'
        ? 'Surat ditandai hilang.'
        : undefined

  function bukaPinjam() {
    setPesan(null)
    setNamaPeminjam('')
    setDialog('pinjam')
  }

  function simpanPinjam() {
    if (!namaPeminjam.trim() || pendingPinjam) return

    setPesan(null)
    mulaiPinjam(async () => {
      try {
        const hasil = await pinjam(documentId, namaPeminjam)
        setPesan({ ok: hasil.ok, teks: hasil.pesan })

        if (hasil.ok) {
          setDialog(null)
          router.refresh()
        }
      } catch (err) {
        console.error('Gagal mencatat peminjaman:', err)
        setPesan({
          ok: false,
          teks: 'Gagal menghubungi server. Periksa koneksi lalu coba lagi.',
        })
      }
    })
  }

  function prosesKembali() {
    if (pendingKembali) return

    setPesan(null)
    mulaiKembali(async () => {
      try {
        const hasil = await kembali(documentId)
        setPesan({ ok: hasil.ok, teks: hasil.pesan })

        if (hasil.ok) router.refresh()
      } catch (err) {
        console.error('Gagal mencatat pengembalian:', err)
        setPesan({
          ok: false,
          teks: 'Gagal menghubungi server. Periksa koneksi lalu coba lagi.',
        })
      }
    })
  }

  function bukaHilang() {
    setPesan(null)
    setCatatanHilang('')
    setDialog('hilang')
  }

  function simpanHilang() {
    if (!catatanHilang.trim() || pendingHilang) return

    setPesan(null)
    mulaiHilang(async () => {
      try {
        const hasil = await tandaiHilang(documentId, catatanHilang)
        setPesan({ ok: hasil.ok, teks: hasil.pesan })

        if (hasil.ok) {
          setDialog(null)
          router.refresh()
        }
      } catch (err) {
        console.error('Gagal menandai surat hilang:', err)
        setPesan({
          ok: false,
          teks: 'Gagal menghubungi server. Periksa koneksi lalu coba lagi.',
        })
      }
    })
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => {
            setPesan(null)
            setDialog('pindah')
          }}
          disabled={!bisaPindah}
          title={bisaPindah ? undefined : alasanTerkunci}
          className="inline-flex items-center gap-2 px-4 py-2.5 bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 rounded-lg text-xs font-semibold shadow-sm transition-all disabled:cursor-not-allowed disabled:opacity-60"
        >
          <ArrowRightLeft className="w-4 h-4" /> Pindah
        </button>

        {bisaKembali ? (
          <button
            type="button"
            onClick={prosesKembali}
            disabled={pendingKembali}
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-semibold shadow-sm transition-all disabled:cursor-not-allowed disabled:opacity-70"
          >
            {pendingKembali ? (
              <RefreshCw className="w-4 h-4 animate-spin" />
            ) : (
              <RotateCcw className="w-4 h-4" />
            )}
            {pendingKembali ? 'Memproses...' : 'Kembali'}
          </button>
        ) : (
          <button
            type="button"
            onClick={bukaPinjam}
            disabled={!bisaPinjam}
            title={bisaPinjam ? undefined : alasanTerkunci}
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-semibold shadow-sm transition-all disabled:cursor-not-allowed disabled:opacity-60"
          >
            <BookOpen className="w-4 h-4" /> Pinjam
          </button>
        )}

        <button
          type="button"
          onClick={bukaHilang}
          disabled={!bisaHilang}
          title={bisaHilang ? undefined : 'Surat sudah ditandai hilang.'}
          className="inline-flex items-center gap-2 px-4 py-2.5 bg-white border border-red-200 hover:bg-red-50 text-red-700 rounded-lg text-xs font-semibold shadow-sm transition-all disabled:cursor-not-allowed disabled:opacity-60"
        >
          <AlertTriangle className="w-4 h-4" /> Tandai hilang
        </button>
      </div>

      {pesan && (
        <div
          role="status"
          className={`flex items-start gap-2 rounded-lg border px-3 py-2 text-xs ${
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

      {dialog === 'pindah' && (
        <DialogPindahLokasi
          documentId={documentId}
          nomorRegister={nomorRegister}
          lokasiSaatIni={lokasiSaatIni}
          status={status}
          onTutup={() => setDialog(null)}
          onBerhasil={(teks) => {
            setPesan({ ok: true, teks })
            router.refresh()
          }}
        />
      )}

      {dialog === 'pinjam' && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="judul-dialog-pinjam"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4"
        >
          <div className="w-full max-w-md bg-white border border-slate-200 rounded-xl shadow-xl">
            <div className="flex items-start justify-between gap-3 p-5 border-b border-slate-100">
              <div>
                <h2 id="judul-dialog-pinjam" className="text-base font-bold text-slate-900">
                  Pinjam surat
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  Catat nama peminjam agar surat bisa dilacak.
                </p>
              </div>
              <button
                type="button"
                onClick={() => !pendingPinjam && setDialog(null)}
                disabled={pendingPinjam}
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
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="nama-peminjam"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Nama peminjam <span className="text-red-600">*</span>
                </label>
                <input
                  id="nama-peminjam"
                  type="text"
                  value={namaPeminjam}
                  onChange={(e) => setNamaPeminjam(e.target.value)}
                  disabled={pendingPinjam}
                  maxLength={150}
                  required
                  autoFocus
                  placeholder="Contoh: Budi Santoso"
                  className="w-full px-3 py-2.5 bg-white border border-slate-200 rounded-lg text-sm text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-600 disabled:bg-slate-50"
                />
              </div>

              {pesan && !pesan.ok && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-xs text-red-700"
                >
                  <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
                  <span>{pesan.teks}</span>
                </div>
              )}
            </div>

            <div className="flex items-center justify-end gap-2 p-5 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setDialog(null)}
                disabled={pendingPinjam}
                className="px-4 py-2.5 rounded-lg text-xs font-semibold text-slate-600 hover:bg-slate-100 transition-colors disabled:cursor-not-allowed"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={simpanPinjam}
                disabled={!namaPeminjam.trim() || pendingPinjam}
                className="inline-flex items-center gap-2 px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-semibold shadow-sm transition-all disabled:cursor-not-allowed disabled:opacity-70"
              >
                {pendingPinjam ? (
                  <RefreshCw className="w-4 h-4 animate-spin" />
                ) : (
                  <BookOpen className="w-4 h-4" />
                )}
                {pendingPinjam ? 'Menyimpan...' : 'Simpan peminjaman'}
              </button>
            </div>
          </div>
        </div>
      )}

      {dialog === 'hilang' && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="judul-dialog-hilang"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4"
        >
          <div className="w-full max-w-md bg-white border border-slate-200 rounded-xl shadow-xl">
            <div className="flex items-start justify-between gap-3 p-5 border-b border-slate-100">
              <div>
                <h2 id="judul-dialog-hilang" className="text-base font-bold text-slate-900">
                  Tandai surat hilang
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  Status surat akan berubah menjadi hilang dan tercatat di riwayat.
                </p>
              </div>
              <button
                type="button"
                onClick={() => !pendingHilang && setDialog(null)}
                disabled={pendingHilang}
                aria-label="Tutup"
                className="p-1 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded transition-colors disabled:cursor-not-allowed"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2.5 text-xs text-amber-800">
                <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
                <span>
                  Surat hilang tidak bisa dipinjam atau dipindah. Isi catatan singkat
                  tentang kejadiannya.
                </span>
              </div>

              <div className="rounded-lg bg-slate-50 border border-slate-200 px-3 py-2.5">
                <p className="text-xs text-slate-500">
                  No. Register{' '}
                  <span className="font-mono font-bold text-emerald-700">
                    {nomorRegister || '-'}
                  </span>
                </p>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="catatan-hilang"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Catatan <span className="text-red-600">*</span>
                </label>
                <textarea
                  id="catatan-hilang"
                  value={catatanHilang}
                  onChange={(e) => setCatatanHilang(e.target.value)}
                  disabled={pendingHilang}
                  maxLength={500}
                  rows={3}
                  required
                  autoFocus
                  placeholder="Contoh: tidak ditemukan di sekat saat pengecekan"
                  className="w-full px-3 py-2.5 bg-white border border-slate-200 rounded-lg text-sm text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-600 disabled:bg-slate-50"
                />
              </div>

              {pesan && !pesan.ok && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-xs text-red-700"
                >
                  <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
                  <span>{pesan.teks}</span>
                </div>
              )}
            </div>

            <div className="flex items-center justify-end gap-2 p-5 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setDialog(null)}
                disabled={pendingHilang}
                className="px-4 py-2.5 rounded-lg text-xs font-semibold text-slate-600 hover:bg-slate-100 transition-colors disabled:cursor-not-allowed"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={simpanHilang}
                disabled={!catatanHilang.trim() || pendingHilang}
                className="inline-flex items-center gap-2 px-4 py-2.5 bg-red-600 hover:bg-red-700 text-white rounded-lg text-xs font-semibold shadow-sm transition-all disabled:cursor-not-allowed disabled:opacity-70"
              >
                {pendingHilang ? (
                  <RefreshCw className="w-4 h-4 animate-spin" />
                ) : (
                  <AlertTriangle className="w-4 h-4" />
                )}
                {pendingHilang ? 'Menyimpan...' : 'Tandai hilang'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
