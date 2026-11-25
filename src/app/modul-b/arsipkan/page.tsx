'use client'

import { Suspense, useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { AlertCircle, Archive, CheckCircle2, Inbox, RefreshCw, Search } from 'lucide-react'
import { createClient } from '@/utils/supabase/client'
import { SELECT_ARSIP, petakanDaftarArsip } from '@/lib/arsip-queries'
import type { BarisArsip } from '@/lib/arsip-queries'

function formatTanggal(tanggal: string | null) {
  if (!tanggal) return '-'
  return new Date(tanggal).toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  })
}

function IsiHalamanAntrean() {
  const searchParams = useSearchParams()
  const pesan = searchParams.get('message')

  const [daftar, setDaftar] = useState<BarisArsip[]>([])
  const [memuat, setMemuat] = useState(true)
  const [galat, setGalat] = useState<string | null>(null)
  const [cari, setCari] = useState('')

  useEffect(() => {
    let aktif = true

    const muatAntrean = async () => {
      try {
        const supabase = createClient()
        const { data, error } = await supabase
          .from('documents')
          .select(SELECT_ARSIP)
          .eq('registration_status', 'terverifikasi')
          .is('lokasi_id', null)
          .order('tanggal', { ascending: true })

        if (!aktif) return
        if (error) throw error

        setDaftar(petakanDaftarArsip(data as unknown as Record<string, unknown>[]))
        setGalat(null)
      } catch (err) {
        console.error('Gagal memuat antrean arsip:', err)
        if (!aktif) return
        setGalat('Gagal memuat antrean arsip. Periksa koneksi lalu muat ulang halaman.')
      } finally {
        if (aktif) setMemuat(false)
      }
    }

    muatAntrean()

    return () => {
      aktif = false
    }
  }, [])

  const hasilCari = useMemo(() => {
    const kata = cari.trim().toLowerCase()
    if (!kata) return daftar

    return daftar.filter((surat) =>
      [surat.nomor_register, surat.nomor, surat.nama_pemohon, surat.nik_pemohon, surat.jenis_nama]
        .filter(Boolean)
        .some((nilai) => String(nilai).toLowerCase().includes(kata))
    )
  }, [daftar, cari])

  return (
    <div className="p-8 space-y-6">
      <div className="border-b border-slate-200 pb-5">
        <h1 className="text-2xl font-bold text-slate-900 tracking-tight flex items-center gap-2">
          <Inbox className="w-6 h-6 text-emerald-600" /> Antrean Arsip
        </h1>
        <p className="text-xs text-slate-500 mt-1">
          Surat terverifikasi yang belum ditempatkan di map/sekat. Urut dari tanggal paling
          lama.
        </p>
      </div>

      {pesan && (
        <div
          role="status"
          className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"
        >
          <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0" />
          <span>{pesan}</span>
        </div>
      )}

      {galat && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
          <span>{galat}</span>
        </div>
      )}

      <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
        <div className="p-4 border-b border-slate-100 bg-slate-50/50 flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="relative w-full sm:w-80">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Cari No. Register, Pemohon, NIK..."
              value={cari}
              onChange={(e) => setCari(e.target.value)}
              className="w-full pl-9 pr-4 py-2 bg-white border border-slate-200 rounded-lg text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-600"
            />
          </div>
          <span className="text-xs text-slate-500 font-medium self-end sm:self-center">
            Menunggu diarsipkan: <strong className="text-slate-900">{hasilCari.length}</strong> surat
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-5 py-3.5">No. Register</th>
                <th className="px-5 py-3.5">Jenis</th>
                <th className="px-5 py-3.5">Pemohon</th>
                <th className="px-5 py-3.5">Tanggal</th>
                <th className="px-5 py-3.5 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              {memuat ? (
                <tr>
                  <td colSpan={5} className="px-5 py-12 text-center text-slate-400">
                    <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-emerald-600" />
                    <span>Memuat antrean arsip...</span>
                  </td>
                </tr>
              ) : hasilCari.length > 0 ? (
                hasilCari.map((surat) => (
                  <tr key={surat.id} className="hover:bg-slate-50 transition-colors">
                    <td className="px-5 py-3.5">
                      <span className="font-mono font-bold text-emerald-700">
                        {surat.nomor_register || '-'}
                      </span>
                      {surat.nomor && (
                        <p className="text-[10px] text-slate-400 font-normal">{surat.nomor}</p>
                      )}
                    </td>
                    <td className="px-5 py-3.5 font-medium text-slate-800">
                      {surat.jenis_nama || 'Surat Pelayanan'}
                    </td>
                    <td className="px-5 py-3.5">
                      <p className="font-semibold text-slate-900">{surat.nama_pemohon || '-'}</p>
                      <p className="font-mono text-[10px] text-slate-400">
                        {surat.nik_pemohon || '-'}
                      </p>
                    </td>
                    <td className="px-5 py-3.5 text-slate-500">{formatTanggal(surat.tanggal)}</td>
                    <td className="px-5 py-3.5 text-right">
                      <Link
                        href={`/modul-b/arsipkan/${surat.id}`}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-semibold shadow-sm transition-all"
                      >
                        <Archive className="w-4 h-4" /> Arsipkan
                      </Link>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={5} className="px-5 py-10 text-center text-slate-400">
                    {daftar.length === 0 ? (
                      <div className="space-y-1">
                        <Inbox className="w-8 h-8 mx-auto mb-2 text-slate-300" />
                        <p className="font-medium text-slate-600">
                          Tidak ada surat yang menunggu diarsipkan.
                        </p>
                        <p className="text-xs">
                          Surat akan muncul di sini setelah diverifikasi di Modul Registrasi.
                        </p>
                      </div>
                    ) : (
                      <p>Tidak ada surat yang cocok dengan pencarian.</p>
                    )}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}

export default function AntreanArsipPage() {
  return (
    <Suspense
      fallback={
        <div className="p-8">
          <div className="py-16 text-center text-slate-400">
            <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-emerald-600" />
            <span className="text-xs">Memuat antrean arsip...</span>
          </div>
        </div>
      }
    >
      <IsiHalamanAntrean />
    </Suspense>
  )
}
