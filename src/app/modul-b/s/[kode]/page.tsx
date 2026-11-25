import { redirect } from 'next/navigation'
import Link from 'next/link'
import { AlertCircle, ArrowLeft, MapPinOff, Plus, ScanBarcode } from 'lucide-react'
import { createClient } from '@/utils/supabase/server'
import { parseKodeLokasi, NAMA_BULAN } from '@/lib/lokasi'

export default async function PintasanSekatPage({
  params,
}: {
  params: Promise<{ kode: string }>
}) {
  const { kode } = await params
  const kodeBersih = decodeURIComponent(kode || '').trim().toUpperCase()

  const supabase = await createClient()

  let lokasiId: string | null = null

  if (kodeBersih) {
    const { data: lokasi } = await supabase
      .from('locations')
      .select('id')
      .eq('kode', kodeBersih)
      .maybeSingle()

    if (lokasi?.id) {
      lokasiId = lokasi.id
    }
  }

  // Jika sekat ditemukan, langsung alihkan ke halaman detail sekat
  if (lokasiId) {
    redirect(`/modul-b/lokasi/${lokasiId}`)
  }

  // Jika tidak ditemukan, tampilkan halaman ramah pengguna (bukan galat 500)
  const infoKode = parseKodeLokasi(kodeBersih)

  return (
    <div className="p-8 space-y-6 max-w-3xl">
      <div className="rounded-2xl border border-emerald-900/20 bg-gradient-to-br from-emerald-800 via-emerald-700 to-slate-600 px-6 py-5 text-white shadow-md shadow-emerald-900/10">
        <Link
          href="/modul-b/lokasi"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-white/70 hover:text-white transition-colors"
        >
          <ArrowLeft className="w-4 h-4" /> Map &amp; Sekat
        </Link>

        <h1 className="mt-3 text-2xl font-bold tracking-tight flex items-center gap-2">
          <MapPinOff className="w-6 h-6 text-amber-200" /> Sekat Tidak Ditemukan
        </h1>
        <p className="text-xs text-white/70 mt-1">
          Pintasan sekat untuk kode{' '}
          <span className="font-mono font-bold text-white">{kodeBersih || '-'}</span>
        </p>
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-gradient-to-br from-slate-100 via-slate-50 to-white shadow-[0_16px_40px_-16px_rgba(15,23,42,0.18)]">
        <div className="p-6 sm:p-8 space-y-5">
          <div className="flex items-start gap-4">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-600 border border-amber-200">
              <AlertCircle className="h-6 w-6" />
            </div>

            <div className="space-y-1.5 min-w-0 flex-1">
              <h2 className="text-base font-semibold text-slate-900">
                Sekat Belum Terdaftar
              </h2>
              <p className="text-xs text-slate-600 leading-relaxed">
                Tidak ditemukan sekat arsip dengan kode{' '}
                <strong className="font-mono font-bold text-slate-900">{kodeBersih}</strong>{' '}
                di sistem penyimpanan database.
              </p>
              {infoKode ? (
                <div className="text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg p-3">
                  Format kode ini valid untuk{' '}
                  <span className="font-semibold">
                    Map Surat {infoKode.jenis === 'masuk' ? 'Masuk' : 'Keluar'} ·{' '}
                    {NAMA_BULAN[infoKode.bulan - 1]} {infoKode.tahun}
                  </span>
                  . Anda dapat membuat sekat untuk tahun {infoKode.tahun} melalui menu Map &amp; Sekat.
                </div>
              ) : (
                <div className="text-xs text-slate-500 bg-slate-50 border border-slate-200 rounded-lg p-3">
                  Format kode tidak dikenali sebagai format sekat resmi. Format standar sekat adalah{' '}
                  <span className="font-mono font-semibold text-slate-700">MSK-YYYY-MM</span> atau{' '}
                  <span className="font-mono font-semibold text-slate-700">KLR-YYYY-MM</span> (contoh: MSK-2026-03).
                </div>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-3 border-t border-slate-100">
            <Link
              href="/modul-b/lokasi"
              className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-semibold shadow-xs transition-colors"
            >
              <Plus className="h-4 w-4" />
              <span>Kelola Map &amp; Sekat</span>
            </Link>

            <Link
              href="/modul-b/scan"
              className="inline-flex items-center gap-1.5 px-4 py-2.5 border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold rounded-lg shadow-xs transition-colors"
            >
              <ScanBarcode className="h-4 w-4 text-emerald-600" />
              <span>Scan / Cari Ulang</span>
            </Link>
          </div>
        </div>
      </div>
    </div>
  )
}
