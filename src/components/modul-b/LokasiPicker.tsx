'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { AlertCircle, CalendarOff, RefreshCw } from 'lucide-react'
import { createClient } from '@/utils/supabase/client'
import { labelLokasi, NAMA_BULAN } from '@/lib/lokasi'
import type { JenisMap, Lokasi } from '@/types/database'

const LABEL_JENIS: Record<JenisMap, string> = {
  masuk: 'Masuk',
  keluar: 'Keluar',
}

/** Baca tahun & bulan dari `defaultTanggal` (format `YYYY-MM-DD`). */
function uraiDefaultTanggal(tanggal?: string | null) {
  if (!tanggal) return null
  const cocok = /^(\d{4})-(\d{2})/.exec(tanggal)
  if (!cocok) return null

  const tahun = Number(cocok[1])
  const bulan = Number(cocok[2])
  if (bulan < 1 || bulan > 12) return null

  return { tahun, bulan }
}

export default function LokasiPicker({
  defaultTanggal,
  onChange,
  disabled = false,
}: {
  /** Tanggal surat; tahun dan bulan awal mengikuti nilainya. */
  defaultTanggal?: string | null
  /** Dipanggil setiap pilihan berubah; `null` bila sekat tidak ditemukan. */
  onChange?: (lokasi: Lokasi | null) => void
  disabled?: boolean
}) {
  const awal = uraiDefaultTanggal(defaultTanggal)

  const [jenis, setJenis] = useState<JenisMap>('masuk')
  const [tahun, setTahun] = useState<number>(awal?.tahun ?? new Date().getFullYear())
  const [bulan, setBulan] = useState<number>(awal?.bulan ?? new Date().getMonth() + 1)

  const [daftarSekat, setDaftarSekat] = useState<Lokasi[]>([])
  const [memuat, setMemuat] = useState(true)
  const [galat, setGalat] = useState<string | null>(null)

  const [hasilHitung, setHasilHitung] = useState<{
    lokasiId: string
    jumlah: number | null
  } | null>(null)

  useEffect(() => {
    let aktif = true

    const muatSekat = async () => {
      try {
        const supabase = createClient()
        const { data, error } = await supabase
          .from('locations')
          .select('*')
          .eq('is_active', true)
          .order('tahun', { ascending: false })
          .order('bulan', { ascending: true })

        if (!aktif) return
        if (error) throw error

        setDaftarSekat((data ?? []) as Lokasi[])
        setGalat(null)
      } catch (err) {
        console.error('Gagal memuat sekat aktif:', err)
        if (!aktif) return
        setGalat('Gagal memuat daftar sekat. Periksa koneksi lalu coba lagi.')
      } finally {
        if (aktif) setMemuat(false)
      }
    }

    muatSekat()

    return () => {
      aktif = false
    }
  }, [])

  const tahunTersedia = useMemo(
    () => Array.from(new Set(daftarSekat.map((sekat) => sekat.tahun))).sort((a, b) => b - a),
    [daftarSekat]
  )

  // Tahun default dari surat mungkin belum punya map; pakai tahun terbaru yang ada.
  const tahunAktif =
    tahunTersedia.length === 0 || tahunTersedia.includes(tahun) ? tahun : tahunTersedia[0]

  const sekat = useMemo(
    () =>
      daftarSekat.find(
        (item) => item.jenis_map === jenis && item.tahun === tahunAktif && item.bulan === bulan
      ) ?? null,
    [daftarSekat, jenis, tahunAktif, bulan]
  )

  // Beri tahu parent tanpa membuat efek bergantung pada identitas callback.
  const onChangeRef = useRef(onChange)
  useEffect(() => {
    onChangeRef.current = onChange
  })

  useEffect(() => {
    onChangeRef.current?.(sekat)
  }, [sekat])

  useEffect(() => {
    if (!sekat) return

    let aktif = true
    const lokasiId = sekat.id

    const hitungSurat = async () => {
      const supabase = createClient()
      const { count, error } = await supabase
        .from('documents')
        .select('id', { count: 'exact', head: true })
        .eq('lokasi_id', lokasiId)

      if (!aktif) return
      if (error) {
        console.error('Gagal menghitung surat di sekat:', error)
        setHasilHitung({ lokasiId, jumlah: null })
      } else {
        setHasilHitung({ lokasiId, jumlah: count ?? 0 })
      }
    }

    hitungSurat()

    return () => {
      aktif = false
    }
  }, [sekat])

  const hasilSurat = sekat && hasilHitung?.lokasiId === sekat.id ? hasilHitung : null
  const memuatJumlah = Boolean(sekat) && hasilSurat === null

  const kelasSelect =
    'w-full px-3 py-2.5 bg-white border border-slate-200 rounded-lg text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-600 disabled:cursor-not-allowed disabled:opacity-60'

  return (
    <div className="space-y-4">
      <div className="space-y-1.5">
        <p className="text-xs font-semibold text-slate-700">Jenis map</p>
        <div className="grid grid-cols-2 gap-1 rounded-lg bg-slate-100 p-1">
          {(['masuk', 'keluar'] as const).map((pilihan) => (
            <button
              key={pilihan}
              type="button"
              aria-pressed={jenis === pilihan}
              disabled={disabled}
              onClick={() => setJenis(pilihan)}
              className={`px-3 py-2 rounded-md text-xs font-semibold transition-colors disabled:cursor-not-allowed ${
                jenis === pilihan
                  ? 'bg-white text-emerald-700 shadow-sm'
                  : 'text-slate-500 hover:text-slate-700'
              }`}
            >
              {LABEL_JENIS[pilihan]}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <label className="block space-y-1.5">
          <span className="text-xs font-semibold text-slate-700">Tahun</span>
          <select
            value={tahunAktif}
            onChange={(e) => setTahun(Number(e.target.value))}
            disabled={disabled || memuat || tahunTersedia.length === 0}
            className={kelasSelect}
          >
            {tahunTersedia.length === 0 ? (
              <option value={tahun}>{tahun}</option>
            ) : (
              tahunTersedia.map((pilihan) => (
                <option key={pilihan} value={pilihan}>
                  {pilihan}
                </option>
              ))
            )}
          </select>
        </label>

        <label className="block space-y-1.5">
          <span className="text-xs font-semibold text-slate-700">Bulan</span>
          <select
            value={bulan}
            onChange={(e) => setBulan(Number(e.target.value))}
            disabled={disabled || memuat}
            className={kelasSelect}
          >
            {NAMA_BULAN.map((nama, index) => (
              <option key={nama} value={index + 1}>
                {nama}
              </option>
            ))}
          </select>
        </label>
      </div>

      {memuat ? (
        <div className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-500">
          <RefreshCw className="w-4 h-4 animate-spin inline mr-2 text-emerald-600" />
          Memuat daftar sekat...
        </div>
      ) : galat ? (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700"
        >
          <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
          <span>{galat}</span>
        </div>
      ) : !sekat ? (
        <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-800">
          <p className="flex items-start gap-2 font-medium">
            <CalendarOff className="w-4 h-4 mt-0.5 shrink-0" />
            Sekat {LABEL_JENIS[jenis]} {NAMA_BULAN[bulan - 1]} {tahun} belum dibuat.
          </p>
          <p className="mt-1.5 pl-6">
            Buat map tahun terlebih dahulu di halaman{' '}
            <Link href="/modul-b/lokasi" className="font-semibold underline hover:text-amber-900">
              Map &amp; Sekat
            </Link>
            .
          </p>
        </div>
      ) : (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3">
          <p className="text-xs font-semibold text-emerald-800">{labelLokasi(sekat)}</p>
          <p className="mt-1 text-xs text-emerald-700">
            Kode <span className="font-mono font-bold">{sekat.kode}</span> ·{' '}
            {memuatJumlah ? '...' : (hasilSurat?.jumlah ?? '-')} surat
            {sekat.lemari ? ` · ${sekat.lemari}` : ''}
          </p>
        </div>
      )}
    </div>
  )
}
