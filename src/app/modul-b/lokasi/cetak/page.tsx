'use client'

import { Suspense, useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { AlertCircle, ArrowLeft, Printer, RefreshCw } from 'lucide-react'
import { createClient } from '@/utils/supabase/client'
import LabelSheet from '@/components/modul-b/LabelSheet'
import type { LabelSekat } from '@/components/modul-b/LabelSheet'
import type { JenisMap } from '@/types/database'

type JenisPilihan = JenisMap | 'semua'

const LABEL_JENIS: Record<JenisMap, string> = {
  masuk: 'Surat Masuk',
  keluar: 'Surat Keluar',
}

const URUTAN_JENIS: Record<JenisMap, number> = { masuk: 0, keluar: 1 }

function tahunDariParam(nilai: string | null) {
  const tahun = Number(nilai)
  return Number.isInteger(tahun) && tahun >= 2000 && tahun <= 2100
    ? tahun
    : new Date().getFullYear()
}

function jenisDariParam(nilai: string | null): JenisPilihan {
  if (nilai === 'keluar' || nilai === 'semua') return nilai
  return 'masuk'
}

function IsiHalamanCetak() {
  const searchParams = useSearchParams()

  const [tahun, setTahun] = useState(() => tahunDariParam(searchParams.get('tahun')))
  const [jenis, setJenis] = useState<JenisPilihan>(() => jenisDariParam(searchParams.get('jenis')))
  const [kolom, setKolom] = useState<2 | 3>(3)

  const [daftarSekat, setDaftarSekat] = useState<LabelSekat[]>([])
  const [memuat, setMemuat] = useState(true)
  const [galat, setGalat] = useState<string | null>(null)

  useEffect(() => {
    let aktif = true

    const muatSekat = async () => {
      try {
        const supabase = createClient()
        const { data, error } = await supabase
          .from('locations')
          .select('kode, jenis_map, tahun, bulan')
          .order('tahun', { ascending: false })
          .order('bulan', { ascending: true })

        if (!aktif) return
        if (error) throw error

        setDaftarSekat((data ?? []) as LabelSekat[])
        setGalat(null)
      } catch (err) {
        console.error('Gagal memuat sekat untuk label:', err)
        if (!aktif) return
        setGalat('Gagal memuat daftar sekat. Periksa koneksi lalu muat ulang halaman.')
      } finally {
        if (aktif) setMemuat(false)
      }
    }

    muatSekat()

    return () => {
      aktif = false
    }
  }, [])

  const tahunTersedia = useMemo(() => {
    const semua = new Set(daftarSekat.map((sekat) => sekat.tahun))
    semua.add(new Date().getFullYear())
    semua.add(tahun)
    return Array.from(semua).sort((a, b) => b - a)
  }, [daftarSekat, tahun])

  const labelTampil = useMemo(
    () =>
      daftarSekat
        .filter(
          (sekat) =>
            sekat.tahun === tahun && (jenis === 'semua' || sekat.jenis_map === jenis)
        )
        .sort(
          (a, b) =>
            URUTAN_JENIS[a.jenis_map] - URUTAN_JENIS[b.jenis_map] || a.bulan - b.bulan
        ),
    [daftarSekat, tahun, jenis]
  )

  const kelasSelect =
    'w-full px-3 py-2.5 bg-white border border-slate-200 rounded-lg text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-600'

  return (
    <div className="p-8 space-y-6 print:p-0 print:space-y-0">
      <style>{`@page { size: A4 portrait; margin: 8mm; }`}</style>

      <div className="print:hidden">
        <Link
          href="/modul-b/lokasi"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-emerald-700 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" /> Map &amp; Sekat
        </Link>
        <h1 className="mt-3 text-2xl font-bold text-slate-900 tracking-tight flex items-center gap-2.5">
          <Printer className="w-6 h-6 text-emerald-600" /> Cetak Label
        </h1>
        <p className="mt-1 text-xs text-slate-500">
          Pilih tahun dan jenis map, lalu cetak ke kertas A4 atau simpan sebagai PDF.
        </p>
      </div>

      {galat && (
        <div
          role="alert"
          className="print:hidden flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
          <span>{galat}</span>
        </div>
      )}

      <div className="print:hidden bg-white border border-slate-200 rounded-xl shadow-sm p-5 space-y-4">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 lg:items-end">
          <div className="space-y-1.5">
            <label htmlFor="tahun-label" className="block text-xs font-semibold text-slate-700">
              Tahun
            </label>
            <select
              id="tahun-label"
              value={tahun}
              onChange={(e) => setTahun(Number(e.target.value))}
              className={kelasSelect}
            >
              {tahunTersedia.map((pilihan) => (
                <option key={pilihan} value={pilihan}>
                  {pilihan}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="jenis-label" className="block text-xs font-semibold text-slate-700">
              Jenis map
            </label>
            <select
              id="jenis-label"
              value={jenis}
              onChange={(e) => setJenis(e.target.value as JenisPilihan)}
              className={kelasSelect}
            >
              <option value="masuk">Surat Masuk</option>
              <option value="keluar">Surat Keluar</option>
              <option value="semua">Keduanya</option>
            </select>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="tata-letak" className="block text-xs font-semibold text-slate-700">
              Tata letak
            </label>
            <select
              id="tata-letak"
              value={kolom}
              onChange={(e) => setKolom(Number(e.target.value) === 2 ? 2 : 3)}
              className={kelasSelect}
            >
              <option value={3}>3 × 8 — 24 label per A4 (bawaan)</option>
              <option value={2}>2 × 8 — label lebih besar</option>
            </select>
          </div>

          <button
            type="button"
            onClick={() => window.print()}
            disabled={memuat || labelTampil.length === 0}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-semibold shadow-sm transition-all disabled:cursor-not-allowed disabled:opacity-60"
          >
            <Printer className="w-4 h-4" /> Cetak / Simpan PDF
          </button>
        </div>

        <p className="text-xs text-slate-500">
          {jenis === 'semua'
            ? 'Menampilkan surat masuk dan keluar.'
            : `Menampilkan ${LABEL_JENIS[jenis].toLowerCase()}.`}{' '}
          <strong className="text-slate-800">{labelTampil.length} label</strong> siap dicetak
          untuk tahun {tahun}.
        </p>
      </div>

      <div className="mx-auto w-full max-w-[210mm] rounded-xl border border-slate-200 bg-white p-4 shadow-sm print:max-w-none print:rounded-none print:border-0 print:p-0 print:shadow-none">
        {memuat ? (
          <div className="print:hidden py-16 text-center text-slate-400">
            <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-emerald-600" />
            <span className="text-xs">Memuat label...</span>
          </div>
        ) : labelTampil.length > 0 ? (
          <LabelSheet lokasi={labelTampil} kolom={kolom} />
        ) : (
          <div className="print:hidden py-16 text-center text-slate-400">
            <Printer className="w-8 h-8 mx-auto mb-2 text-slate-300" />
            <p className="font-medium text-slate-600">
              Belum ada sekat untuk tahun {tahun} pada pilihan ini.
            </p>
            <p className="mt-1 text-xs">
              Buat map tahun terlebih dahulu di halaman{' '}
              <Link href="/modul-b/lokasi" className="text-emerald-700 font-medium hover:underline">
                Map &amp; Sekat
              </Link>
              .
            </p>
          </div>
        )}
      </div>
    </div>
  )
}

export default function CetakLabelPage() {
  return (
    <Suspense
      fallback={
        <div className="p-8">
          <div className="py-16 text-center text-slate-400">
            <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-emerald-600" />
            <span className="text-xs">Memuat halaman cetak...</span>
          </div>
        </div>
      }
    >
      <IsiHalamanCetak />
    </Suspense>
  )
}
