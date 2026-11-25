'use client'

import { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import {
  AlertCircle,
  Archive,
  Inbox,
  Paperclip,
  RefreshCw,
  RotateCcw,
  Search,
} from 'lucide-react'
import { createClient } from '@/utils/supabase/client'
import {
  SELECT_ARSIP,
  petakanDaftarArsip,
  saringArsip,
} from '@/lib/arsip-queries'
import type { BarisArsip } from '@/lib/arsip-queries'
import { labelLokasi, NAMA_BULAN } from '@/lib/lokasi'
import StatusArsipBadge from '@/components/modul-b/StatusArsipBadge'
import type { ArchiveStatus } from '@/types/database'

function formatTanggal(tanggal: string | null) {
  if (!tanggal) return '-'
  return new Date(tanggal).toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  })
}

const OPSI_STATUS: { value: ArchiveStatus; label: string }[] = [
  { value: 'tersedia', label: 'Tersedia' },
  { value: 'dipinjam', label: 'Dipinjam' },
  { value: 'hilang', label: 'Hilang' },
]

const KELAS_SELECT =
  'w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-600'

export default function DaftarArsipPage() {
  const [daftar, setDaftar] = useState<BarisArsip[]>([])
  const [memuat, setMemuat] = useState(true)
  const [galat, setGalat] = useState<string | null>(null)

  const [cari, setCari] = useState('')
  const [jenis, setJenis] = useState('')
  const [jenisMap, setJenisMap] = useState('')
  const [tahun, setTahun] = useState('')
  const [bulan, setBulan] = useState('')
  const [status, setStatus] = useState('')

  useEffect(() => {
    let aktif = true

    const muatArsip = async () => {
      try {
        const supabase = createClient()
        const { data, error } = await supabase
          .from('documents')
          .select(SELECT_ARSIP)
          .not('lokasi_id', 'is', null)
          .order('tanggal', { ascending: false })

        if (!aktif) return
        if (error) throw error

        setDaftar(petakanDaftarArsip(data as unknown as Record<string, unknown>[]))
        setGalat(null)
      } catch (err) {
        console.error('Gagal memuat daftar arsip:', err)
        if (!aktif) return
        setGalat('Gagal memuat daftar arsip. Periksa koneksi lalu muat ulang halaman.')
      } finally {
        if (aktif) setMemuat(false)
      }
    }

    muatArsip()

    return () => {
      aktif = false
    }
  }, [])

  const opsiJenis = useMemo(() => {
    const map = new Map<string, string>()
    for (const surat of daftar) {
      if (surat.jenis_kode) {
        map.set(surat.jenis_kode, surat.jenis_nama || surat.jenis_kode)
      }
    }
    return Array.from(map, ([kode, nama]) => ({ kode, nama })).sort((a, b) =>
      a.nama.localeCompare(b.nama, 'id')
    )
  }, [daftar])

  const opsiTahun = useMemo(() => {
    return Array.from(
      new Set(
        daftar
          .map((surat) => surat.lokasi?.tahun)
          .filter((nilai): nilai is number => typeof nilai === 'number')
      )
    ).sort((a, b) => b - a)
  }, [daftar])

  const hasil = useMemo(() => {
    let baris = saringArsip(daftar, cari)

    if (jenis) baris = baris.filter((surat) => surat.jenis_kode === jenis)
    if (jenisMap) baris = baris.filter((surat) => surat.lokasi?.jenis_map === jenisMap)
    if (tahun) baris = baris.filter((surat) => surat.lokasi?.tahun === Number(tahun))
    if (bulan) baris = baris.filter((surat) => surat.lokasi?.bulan === Number(bulan))
    if (status) baris = baris.filter((surat) => surat.status === status)

    return baris
  }, [daftar, cari, jenis, jenisMap, tahun, bulan, status])

  const adaFilter = Boolean(cari || jenis || jenisMap || tahun || bulan || status)

  function resetFilter() {
    setCari('')
    setJenis('')
    setJenisMap('')
    setTahun('')
    setBulan('')
    setStatus('')
  }

  return (
    <div className="p-8 space-y-6">
      <div className="border-b border-slate-200 pb-5">
        <h1 className="text-2xl font-bold text-slate-900 tracking-tight flex items-center gap-2">
          <Archive className="w-6 h-6 text-emerald-600" /> Daftar Arsip
        </h1>
        <p className="text-xs text-slate-500 mt-1">
          Surat yang sudah ditempatkan di map/sekat. Gunakan filter dan pencarian untuk
          menemukan surat tertentu.
        </p>
      </div>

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
        <div className="p-4 border-b border-slate-100 bg-slate-50/50 space-y-3">
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-6">
            <div className="relative xl:col-span-2">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                placeholder="Cari no. register, nomor surat, nama, NIK..."
                value={cari}
                onChange={(e) => setCari(e.target.value)}
                aria-label="Cari surat di daftar arsip"
                className="w-full pl-9 pr-4 py-2 bg-white border border-slate-200 rounded-lg text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
            </div>

            <label className="sr-only" htmlFor="filter-jenis">
              Jenis surat
            </label>
            <select
              id="filter-jenis"
              value={jenis}
              onChange={(e) => setJenis(e.target.value)}
              className={KELAS_SELECT}
            >
              <option value="">Semua jenis surat</option>
              {opsiJenis.map((opsi) => (
                <option key={opsi.kode} value={opsi.kode}>
                  {opsi.nama}
                </option>
              ))}
            </select>

            <label className="sr-only" htmlFor="filter-jenis-map">
              Jenis map
            </label>
            <select
              id="filter-jenis-map"
              value={jenisMap}
              onChange={(e) => setJenisMap(e.target.value)}
              className={KELAS_SELECT}
            >
              <option value="">Semua jenis map</option>
              <option value="masuk">Surat Masuk</option>
              <option value="keluar">Surat Keluar</option>
            </select>

            <label className="sr-only" htmlFor="filter-tahun">
              Tahun
            </label>
            <select
              id="filter-tahun"
              value={tahun}
              onChange={(e) => setTahun(e.target.value)}
              className={KELAS_SELECT}
            >
              <option value="">Semua tahun</option>
              {opsiTahun.map((nilai) => (
                <option key={nilai} value={nilai}>
                  {nilai}
                </option>
              ))}
            </select>

            <label className="sr-only" htmlFor="filter-bulan">
              Bulan
            </label>
            <select
              id="filter-bulan"
              value={bulan}
              onChange={(e) => setBulan(e.target.value)}
              className={KELAS_SELECT}
            >
              <option value="">Semua bulan</option>
              {NAMA_BULAN.map((nama, index) => (
                <option key={nama} value={index + 1}>
                  {nama}
                </option>
              ))}
            </select>

            <label className="sr-only" htmlFor="filter-status">
              Status arsip
            </label>
            <select
              id="filter-status"
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              className={KELAS_SELECT}
            >
              <option value="">Semua status</option>
              {OPSI_STATUS.map((opsi) => (
                <option key={opsi.value} value={opsi.value}>
                  {opsi.label}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs text-slate-500 font-medium">
              Menampilkan <strong className="text-slate-900">{hasil.length}</strong> dari{' '}
              <strong className="text-slate-900">{daftar.length}</strong> surat
            </span>

            {adaFilter && (
              <button
                type="button"
                onClick={resetFilter}
                className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold text-slate-600 hover:bg-slate-100 transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5" /> Reset filter
              </button>
            )}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-5 py-3.5">No. Register</th>
                <th className="px-5 py-3.5">Jenis</th>
                <th className="px-5 py-3.5">Pemohon</th>
                <th className="px-5 py-3.5">Lokasi</th>
                <th className="px-5 py-3.5">Tanggal</th>
                <th className="px-5 py-3.5">Status</th>
                <th className="px-5 py-3.5 text-center">Berkas</th>
                <th className="px-5 py-3.5 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              {memuat ? (
                <tr>
                  <td colSpan={8} className="px-5 py-12 text-center text-slate-400">
                    <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-emerald-600" />
                    <span>Memuat daftar arsip...</span>
                  </td>
                </tr>
              ) : hasil.length > 0 ? (
                hasil.map((surat) => (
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
                    <td className="px-5 py-3.5">
                      {surat.lokasi ? (
                        <>
                          <span className="font-mono font-bold text-slate-800">
                            {surat.lokasi.kode}
                          </span>
                          <p className="text-[10px] text-slate-400">
                            {labelLokasi(surat.lokasi)}
                          </p>
                        </>
                      ) : (
                        <span className="text-slate-400">-</span>
                      )}
                    </td>
                    <td className="px-5 py-3.5 text-slate-500">
                      {formatTanggal(surat.tanggal)}
                    </td>
                    <td className="px-5 py-3.5">
                      <StatusArsipBadge status={surat.status} />
                    </td>
                    <td className="px-5 py-3.5 text-center">
                      {surat.file_url ? (
                        <span
                          title="Ada berkas digital"
                          className="inline-flex p-1 rounded text-emerald-600"
                        >
                          <Paperclip className="w-4 h-4" aria-hidden="true" />
                        </span>
                      ) : (
                        <span className="text-slate-300" aria-label="Tidak ada berkas">
                          -
                        </span>
                      )}
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <Link
                        href={`/modul-b/arsip/${surat.id}`}
                        className="inline-flex items-center justify-center px-3 py-1.5 bg-white border border-slate-200 hover:bg-emerald-50 hover:border-emerald-200 hover:text-emerald-700 text-slate-700 rounded-lg text-xs font-semibold shadow-sm transition-all"
                      >
                        Detail
                      </Link>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={8} className="px-5 py-10 text-center text-slate-400">
                    {daftar.length === 0 ? (
                      <div className="space-y-1">
                        <Inbox className="w-8 h-8 mx-auto mb-2 text-slate-300" />
                        <p className="font-medium text-slate-600">
                          Belum ada surat yang diarsipkan.
                        </p>
                        <p className="text-xs">
                          Arsipkan surat terverifikasi dari halaman{' '}
                          <Link
                            href="/modul-b/arsipkan"
                            className="font-semibold text-emerald-700 hover:text-emerald-800"
                          >
                            Antrean Arsip
                          </Link>
                          .
                        </p>
                      </div>
                    ) : (
                      <div className="space-y-2">
                        <p className="font-medium text-slate-600">
                          Tidak ada surat yang cocok dengan filter.
                        </p>
                        <button
                          type="button"
                          onClick={resetFilter}
                          className="text-xs font-semibold text-emerald-700 hover:text-emerald-800"
                        >
                          Reset filter
                        </button>
                      </div>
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
