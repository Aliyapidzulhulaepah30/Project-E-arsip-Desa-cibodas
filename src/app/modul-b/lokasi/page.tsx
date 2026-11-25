'use client'

import { useEffect, useMemo, useState, useTransition } from 'react'
import Link from 'next/link'
import {
  AlertCircle,
  CalendarPlus,
  CheckCircle2,
  Edit,
  Eye,
  Map as MapIcon,
  PlusCircle,
  RefreshCw,
  X,
} from 'lucide-react'
import { createClient } from '@/utils/supabase/client'
import { NAMA_BULAN } from '@/lib/lokasi'
import DialogUbahSekat from '@/components/modul-b/DialogUbahSekat'
import type { SekatDiubah } from '@/components/modul-b/DialogUbahSekat'
import type { JenisMap } from '@/types/database'
import { buatMapTahun } from './actions'

type FilterJenis = 'semua' | JenisMap

const LABEL_JENIS: Record<JenisMap, string> = {
  masuk: 'Surat Masuk',
  keluar: 'Surat Keluar',
}

const URUTAN_JENIS: Record<JenisMap, number> = { masuk: 0, keluar: 1 }

// PostgREST membatasi jumlah baris per permintaan, jadi hitungan surat diambil
// bertahap supaya tetap benar walau arsip sudah besar.
const UKURAN_HALAMAN = 1000

function urutkanSekat(a: SekatDiubah, b: SekatDiubah) {
  if (a.tahun !== b.tahun) return b.tahun - a.tahun
  if (a.jenis_map !== b.jenis_map) return URUTAN_JENIS[a.jenis_map] - URUTAN_JENIS[b.jenis_map]
  return a.bulan - b.bulan
}

async function ambilDataSekat() {
  const supabase = createClient()

  const { data: sekat, error: galatSekat } = await supabase
    .from('locations')
    .select('id, kode, jenis_map, tahun, bulan, lemari, catatan, is_active')

  if (galatSekat) throw galatSekat

  const jumlahSurat = new Map<string, number>()

  for (let mulai = 0; ; mulai += UKURAN_HALAMAN) {
    const { data: dokumen, error } = await supabase
      .from('documents')
      .select('lokasi_id')
      .not('lokasi_id', 'is', null)
      .order('id', { ascending: true })
      .range(mulai, mulai + UKURAN_HALAMAN - 1)

    if (error) throw error

    const baris = (dokumen ?? []) as { lokasi_id: string | null }[]
    for (const { lokasi_id } of baris) {
      if (lokasi_id) jumlahSurat.set(lokasi_id, (jumlahSurat.get(lokasi_id) ?? 0) + 1)
    }

    if (baris.length < UKURAN_HALAMAN) break
  }

  return {
    sekat: ((sekat ?? []) as SekatDiubah[]).sort(urutkanSekat),
    jumlahSurat,
  }
}

const kelasSelect =
  'px-3 py-2 bg-white border border-slate-200 rounded-lg text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-600'

export default function MapSekatPage() {
  const tahunIni = new Date().getFullYear()

  const [daftarSekat, setDaftarSekat] = useState<SekatDiubah[]>([])
  const [jumlahSurat, setJumlahSurat] = useState<Map<string, number>>(new Map())
  const [memuat, setMemuat] = useState(true)
  const [galat, setGalat] = useState<string | null>(null)
  const [filterTahun, setFilterTahun] = useState<string>('semua')
  const [filterJenis, setFilterJenis] = useState<FilterJenis>('semua')

  const [dialogTerbuka, setDialogTerbuka] = useState(false)
  const [sekatDiubah, setSekatDiubah] = useState<SekatDiubah | null>(null)
  const [tahunBaru, setTahunBaru] = useState(tahunIni)
  const [pesan, setPesan] = useState<{ ok: boolean; teks: string } | null>(null)
  const [pending, mulaiTransisi] = useTransition()
  // Dinaikkan setiap kali daftar perlu dimuat ulang (mis. setelah membuat sekat).
  const [versiMuat, setVersiMuat] = useState(0)

  useEffect(() => {
    let aktif = true

    const muatData = async () => {
      try {
        const hasil = await ambilDataSekat()
        if (!aktif) return
        setDaftarSekat(hasil.sekat)
        setJumlahSurat(hasil.jumlahSurat)
        setGalat(null)
      } catch (err) {
        console.error('Gagal memuat daftar sekat:', err)
        if (!aktif) return
        setGalat('Gagal memuat daftar sekat. Periksa koneksi lalu muat ulang halaman.')
      } finally {
        if (aktif) setMemuat(false)
      }
    }

    muatData()

    return () => {
      aktif = false
    }
  }, [versiMuat])

  const tahunTersedia = useMemo(
    () => Array.from(new Set(daftarSekat.map((sekat) => sekat.tahun))).sort((a, b) => b - a),
    [daftarSekat]
  )

  const pilihanTahun = useMemo(() => {
    const semua = new Set<number>(tahunTersedia)
    for (let tahun = tahunIni - 1; tahun <= tahunIni + 2; tahun += 1) semua.add(tahun)
    return Array.from(semua).sort((a, b) => b - a)
  }, [tahunTersedia, tahunIni])

  const sekatTampil = useMemo(
    () =>
      daftarSekat.filter(
        (sekat) =>
          (filterTahun === 'semua' || sekat.tahun === Number(filterTahun)) &&
          (filterJenis === 'semua' || sekat.jenis_map === filterJenis)
      ),
    [daftarSekat, filterTahun, filterJenis]
  )

  const totalSuratTampil = useMemo(
    () => sekatTampil.reduce((total, sekat) => total + (jumlahSurat.get(sekat.id) ?? 0), 0),
    [sekatTampil, jumlahSurat]
  )

  function bukaDialog(tahun: number) {
    setTahunBaru(tahun)
    setPesan(null)
    setDialogTerbuka(true)
  }

  function tutupDialog() {
    if (pending) return
    setDialogTerbuka(false)
    setPesan(null)
  }

  function buatSekat() {
    mulaiTransisi(async () => {
      try {
        const hasil = await buatMapTahun(tahunBaru)
        setPesan({ ok: hasil.ok, teks: hasil.pesan })
        if (hasil.ok) {
          setMemuat(true)
          setVersiMuat((versi) => versi + 1)
        }
      } catch (err) {
        console.error('Gagal membuat map tahun:', err)
        setPesan({
          ok: false,
          teks: 'Gagal menghubungi server. Periksa koneksi lalu coba lagi.',
        })
      }
    })
  }

  return (
    <div className="p-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight flex items-center gap-2">
            <MapIcon className="w-6 h-6 text-emerald-600" /> Map &amp; Sekat
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Satu sekat bulan = satu lokasi arsip. Kode sekat dipakai sebagai isi barcode.
          </p>
        </div>

        <button
          type="button"
          onClick={() => bukaDialog(tahunIni)}
          className="inline-flex items-center gap-2 px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-semibold shadow-sm transition-all self-start sm:self-auto"
        >
          <PlusCircle className="w-4 h-4" /> Buat map tahun…
        </button>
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
        <div className="p-4 border-b border-slate-100 bg-slate-50/50 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Filter tahun"
              value={filterTahun}
              onChange={(e) => setFilterTahun(e.target.value)}
              className={kelasSelect}
            >
              <option value="semua">Semua tahun</option>
              {tahunTersedia.map((tahun) => (
                <option key={tahun} value={tahun}>
                  {tahun}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter jenis map"
              value={filterJenis}
              onChange={(e) => setFilterJenis(e.target.value as FilterJenis)}
              className={kelasSelect}
            >
              <option value="semua">Semua map</option>
              <option value="masuk">Surat Masuk</option>
              <option value="keluar">Surat Keluar</option>
            </select>
          </div>

          <span className="text-xs text-slate-500 font-medium">
            {sekatTampil.length} sekat · {totalSuratTampil} surat
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-5 py-3.5">Kode</th>
                <th className="px-5 py-3.5">Map</th>
                <th className="px-5 py-3.5">Bulan</th>
                <th className="px-5 py-3.5">Lemari</th>
                <th className="px-5 py-3.5 text-right">Jumlah Surat</th>
                <th className="px-5 py-3.5 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              {memuat ? (
                <tr>
                  <td colSpan={6} className="px-5 py-12 text-center text-slate-400">
                    <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-emerald-600" />
                    <span>Memuat daftar sekat...</span>
                  </td>
                </tr>
              ) : sekatTampil.length > 0 ? (
                sekatTampil.map((sekat) => (
                  <tr key={sekat.id} className="hover:bg-slate-50 transition-colors">
                    <td className="px-5 py-3.5">
                      <span className="font-mono font-bold text-emerald-700">{sekat.kode}</span>
                      {!sekat.is_active && (
                        <span className="ml-2 inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-100 text-slate-500 border border-slate-200">
                          Nonaktif
                        </span>
                      )}
                    </td>
                    <td className="px-5 py-3.5 font-medium text-slate-800">
                      {LABEL_JENIS[sekat.jenis_map]}
                    </td>
                    <td className="px-5 py-3.5">
                      {NAMA_BULAN[sekat.bulan - 1] ?? sekat.bulan}
                      <span className="text-slate-400"> · {sekat.tahun}</span>
                    </td>
                    <td className="px-5 py-3.5 text-slate-500">{sekat.lemari || '-'}</td>
                    <td className="px-5 py-3.5 text-right font-semibold text-slate-900">
                      {jumlahSurat.get(sekat.id) ?? 0}
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => setSekatDiubah(sekat)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-slate-500 hover:text-emerald-700 hover:bg-emerald-50 font-medium transition-colors"
                          title="Ubah lemari, catatan, dan status sekat"
                        >
                          <Edit className="w-4 h-4" /> Ubah
                        </button>
                        <Link
                          href={`/modul-b/lokasi/${sekat.id}`}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-emerald-700 hover:bg-emerald-50 font-medium transition-colors"
                          title="Lihat detail sekat"
                        >
                          <Eye className="w-4 h-4" /> Detail
                        </Link>
                      </div>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={6} className="px-5 py-10 text-center text-slate-400">
                    {daftarSekat.length === 0 ? (
                      <div className="space-y-3">
                        <p>Belum ada sekat. Buat map tahun {tahunIni} sekarang.</p>
                        <button
                          type="button"
                          onClick={() => bukaDialog(tahunIni)}
                          className="inline-flex items-center gap-2 px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-semibold shadow-sm transition-all"
                        >
                          <CalendarPlus className="w-4 h-4" /> Buat map tahun ini
                        </button>
                      </div>
                    ) : (
                      <p>Tidak ada sekat yang cocok dengan filter.</p>
                    )}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {sekatDiubah && (
        <DialogUbahSekat
          key={sekatDiubah.id}
          sekat={sekatDiubah}
          onTutup={() => setSekatDiubah(null)}
          onTersimpan={() => {
            setMemuat(true)
            setVersiMuat((versi) => versi + 1)
          }}
        />
      )}

      {dialogTerbuka && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="judul-dialog-map-tahun"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4"
        >
          <div className="w-full max-w-md bg-white border border-slate-200 rounded-xl shadow-xl">
            <div className="flex items-start justify-between gap-3 p-5 border-b border-slate-100">
              <h2 id="judul-dialog-map-tahun" className="text-base font-bold text-slate-900">
                Buat map tahun baru
              </h2>
              <button
                type="button"
                onClick={tutupDialog}
                disabled={pending}
                aria-label="Tutup"
                className="p-1 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded transition-colors disabled:cursor-not-allowed"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-3">
              <label htmlFor="tahun-map" className="block text-xs font-semibold text-slate-700">
                Tahun
              </label>
              <select
                id="tahun-map"
                value={tahunBaru}
                onChange={(e) => setTahunBaru(Number(e.target.value))}
                disabled={pending}
                className="w-full px-3 py-2.5 bg-white border border-slate-200 rounded-lg text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-600"
              >
                {pilihanTahun.map((tahun) => (
                  <option key={tahun} value={tahun}>
                    {tahun}
                  </option>
                ))}
              </select>

              <p className="text-xs text-slate-500">
                Sistem membuat 24 sekat: 12 surat masuk dan 12 surat keluar. Sekat yang kodenya
                sudah ada akan dilewati, jadi aman dijalankan ulang.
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
                onClick={tutupDialog}
                disabled={pending}
                className="px-4 py-2.5 rounded-lg text-xs font-semibold text-slate-600 hover:bg-slate-100 transition-colors disabled:cursor-not-allowed"
              >
                Tutup
              </button>
              <button
                type="button"
                onClick={buatSekat}
                disabled={pending}
                className="inline-flex items-center gap-2 px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-semibold shadow-sm transition-all disabled:cursor-not-allowed disabled:opacity-70"
              >
                {pending ? (
                  <RefreshCw className="w-4 h-4 animate-spin" />
                ) : (
                  <CalendarPlus className="w-4 h-4" />
                )}
                {pending ? 'Memproses...' : 'Buat 24 sekat'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
