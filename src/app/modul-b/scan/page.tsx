'use client'

import { Suspense, useEffect, useRef, useState, useTransition } from 'react'
import dynamic from 'next/dynamic'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import {
  AlertCircle,
  Camera,
  ExternalLink,
  FileText,
  Info,
  MapPin,
  RefreshCw,
  ScanBarcode,
  Search,
  X,
} from 'lucide-react'
import { createClient } from '@/utils/supabase/client'
import {
  SELECT_ARSIP,
  petakanDaftarArsip,
  saringArsip,
  type BarisArsip,
} from '@/lib/arsip-queries'
import { parseKodeLokasi, labelLokasi } from '@/lib/lokasi'
import { PageHeader } from '@/components/layout/PageHeader'
import type { ArchiveStatus } from '@/types/database'

// Komponen BarcodeScanner dimuat secara dinamis tanpa SSR
const BarcodeScanner = dynamic(
  () => import('@/components/modul-b/BarcodeScanner'),
  {
    ssr: false,
    loading: () => (
      <div className="flex flex-col items-center justify-center p-8 bg-slate-900 text-white rounded-2xl border border-slate-800 min-h-[260px]">
        <RefreshCw className="h-6 w-6 animate-spin text-emerald-400 mb-2" />
        <p className="text-xs font-medium text-slate-300">Menyiapkan pemindai kamera...</p>
      </div>
    ),
  }
)

const BADGE_STATUS: Record<ArchiveStatus, { label: string; kelas: string }> = {
  tersedia: {
    label: 'Tersedia',
    kelas: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  },
  dipinjam: {
    label: 'Dipinjam',
    kelas: 'bg-amber-50 text-amber-700 border-amber-200',
  },
  hilang: {
    label: 'Hilang',
    kelas: 'bg-red-50 text-red-700 border-red-200',
  },
}

function formatTanggal(tanggal: string | null) {
  if (!tanggal) return '-'
  return new Date(tanggal).toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  })
}

function bunyikanSukses() {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
    if (!AudioCtx) return
    const ctx = new AudioCtx()
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = 'sine'
    osc.frequency.setValueAtTime(880, ctx.currentTime)
    gain.gain.setValueAtTime(0.08, ctx.currentTime)
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.12)
    osc.connect(gain)
    gain.connect(ctx.destination)
    osc.start()
    osc.stop(ctx.currentTime + 0.12)
  } catch {
    // Abaikan jika tidak didukung peramban
  }
}

function getarkanSingkat() {
  try {
    if (typeof window !== 'undefined' && 'vibrate' in navigator) {
      navigator.vibrate?.(80)
    }
  } catch {
    // Abaikan jika tidak didukung
  }
}

function FormScanDanCari() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const queryAwal = searchParams.get('q') ?? ''

  const inputRef = useRef<HTMLInputElement>(null)
  const [teks, setTeks] = useState(queryAwal)
  const [kataKunciTerakhir, setKataKunciTerakhir] = useState('')
  const [sedangProses, mulaiTransisi] = useTransition()
  const [tampilkanKamera, setTampilkanKamera] = useState(false)

  // State galat & hasil pencarian
  const [galatSekat, setGalatSekat] = useState<{ kode: string; pesan: string } | null>(null)
  const [galatUmum, setGalatUmum] = useState<string | null>(null)
  const [hasilCari, setHasilCari] = useState<BarisArsip[] | null>(null)

  // Fokus otomatis ke input saat halaman dibuka
  useEffect(() => {
    inputRef.current?.focus()
  }, [])

  // Jalankan pencarian otomatis jika ada query param `q` di URL
  useEffect(() => {
    if (queryAwal) {
      void prosesPencarian(queryAwal)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  async function prosesPencarian(inputString: string) {
    const raw = inputString.trim()
    if (!raw) {
      inputRef.current?.focus()
      return
    }

    setGalatSekat(null)
    setGalatUmum(null)
    setKataKunciTerakhir(raw)

    mulaiTransisi(async () => {
      try {
        const supabase = createClient()
        const teksUpper = raw.toUpperCase()

        // 1. Cek format kode sekat (mis. MSK-2026-03 atau KLR-2026-11)
        const infoLokasi = parseKodeLokasi(teksUpper)
        if (infoLokasi !== null) {
          const { data: lokasi, error: errLokasi } = await supabase
            .from('locations')
            .select('id, kode')
            .eq('kode', teksUpper)
            .maybeSingle()

          if (errLokasi) throw errLokasi

          if (lokasi) {
            bunyikanSukses()
            getarkanSingkat()
            router.push(`/modul-b/lokasi/${lokasi.id}`)
            return
          }

          // Sekat belum dibuat
          setGalatSekat({
            kode: teksUpper,
            pesan: `Sekat "${teksUpper}" belum dibuat di sistem.`,
          })
          setHasilCari(null)
          inputRef.current?.focus()
          inputRef.current?.select()
          return
        }

        // 2. Cek kecocokan persis pada documents.nomor_register
        const { data: docExact, error: errDoc } = await supabase
          .from('documents')
          .select('id, nomor_register')
          .ilike('nomor_register', raw)
          .maybeSingle()

        if (errDoc) throw errDoc

        if (docExact) {
          bunyikanSukses()
          getarkanSingkat()
          router.push(`/modul-b/arsip/${docExact.id}`)
          return
        }

        // 3. Selain itu -> Pencarian teks (nomor_register, nomor surat, nama, NIK)
        const { data: semuaDokumen, error: errSemua } = await supabase
          .from('documents')
          .select(SELECT_ARSIP)
          .order('tanggal', { ascending: false })

        if (errSemua) throw errSemua

        const daftarDipetakan = petakanDaftarArsip(
          semuaDokumen as unknown as Record<string, unknown>[]
        )

        // Saring di klien pada no. register, nomor surat, nama, dan NIK.
        const tersaring = saringArsip(daftarDipetakan, raw)

        if (tersaring.length > 0) {
          bunyikanSukses()
          getarkanSingkat()
        }

        setHasilCari(tersaring)
      } catch (err) {
        console.error('Galat saat mencari arsip:', err)
        setGalatUmum('Terjadi kesalahan saat memproses pencarian. Periksa koneksi lalu coba lagi.')
      } finally {
        // Pertahankan fokus input untuk pemindaian berikutnya
        inputRef.current?.focus()
        inputRef.current?.select()
      }
    })
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    void prosesPencarian(teks)
  }

  function bersihkanInput() {
    setTeks('')
    setGalatSekat(null)
    setGalatUmum(null)
    setHasilCari(null)
    setKataKunciTerakhir('')
    inputRef.current?.focus()
  }

  return (
    <div className="space-y-6">
      {/* Pemindai Kamera (ZXing) jika tombol kamera diaktifkan */}
      {tampilkanKamera && (
        <BarcodeScanner
          onScan={(hasilBarcode) => {
            setTampilkanKamera(false)
            setTeks(hasilBarcode)
            void prosesPencarian(hasilBarcode)
          }}
          onTutup={() => {
            setTampilkanKamera(false)
            inputRef.current?.focus()
          }}
        />
      )}

      {/* Box Scan Utama */}
      <section className="overflow-hidden rounded-xl border border-slate-200 bg-gradient-to-br from-slate-100 via-slate-50 to-white shadow-[0_16px_40px_-16px_rgba(15,23,42,0.18)]">
        <div className="p-6 sm:p-8 space-y-4">
          <form onSubmit={handleSubmit} className="space-y-3">
            <label
              htmlFor="input-scan"
              className="block text-xs font-semibold uppercase tracking-wider text-slate-500"
            >
              Scan Barcode atau Ketik Kata Kunci
            </label>

            <div className="relative flex items-center">
              <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-4 text-slate-400">
                <ScanBarcode className="h-6 w-6 text-emerald-600" />
              </div>

              <input
                ref={inputRef}
                id="input-scan"
                type="text"
                value={teks}
                onChange={(e) => setTeks(e.target.value)}
                disabled={sedangProses}
                autoFocus
                placeholder="Arahkan scanner ke barcode sekat atau ketik no. register / nama / NIK..."
                className="w-full rounded-xl border border-slate-300 bg-white py-3.5 pl-12 pr-28 text-sm sm:text-base font-medium text-slate-900 placeholder:text-slate-400 focus:border-emerald-500 focus:outline-hidden focus:ring-3 focus:ring-emerald-500/20 transition-all disabled:bg-slate-50 disabled:opacity-75"
              />

              <div className="absolute inset-y-0 right-1.5 flex items-center gap-1">
                {teks && (
                  <button
                    type="button"
                    onClick={bersihkanInput}
                    className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg transition-colors"
                    title="Bersihkan input"
                  >
                    <X className="h-4 w-4" />
                  </button>
                )}

                <button
                  type="submit"
                  disabled={sedangProses || !teks.trim()}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-semibold shadow-xs transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {sedangProses ? (
                    <RefreshCw className="h-4 w-4 animate-spin" />
                  ) : (
                    <Search className="h-4 w-4" />
                  )}
                  <span>{sedangProses ? 'Mencari...' : 'Cari'}</span>
                </button>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pt-1 text-xs text-slate-500">
              <p>
                Bisa scan barcode sekat (mis. <span className="font-mono font-bold text-slate-700">MSK-2026-03</span>),
                nomor register, nama pemohon, atau NIK.
              </p>

              <button
                type="button"
                onClick={() => setTampilkanKamera((prev) => !prev)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold shadow-xs transition-colors ${
                  tampilkanKamera
                    ? 'border-emerald-600 bg-emerald-50 text-emerald-700'
                    : 'border-slate-200 bg-white hover:bg-slate-50 text-slate-700 hover:text-emerald-700'
                }`}
                title={tampilkanKamera ? 'Tutup kamera pemindai' : 'Buka kamera pemindai barcode'}
              >
                <Camera className="h-3.5 w-3.5 text-emerald-600" />
                <span>{tampilkanKamera ? 'Tutup Kamera' : 'Pakai Kamera'}</span>
              </button>
            </div>
          </form>
        </div>
      </section>

      {/* Pesan Galat Sekat Belum Dibuat */}
      {galatSekat && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-xs text-red-800 animate-in fade-in duration-150"
        >
          <AlertCircle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <p className="font-semibold text-sm">
              Sekat <span className="font-mono">{galatSekat.kode}</span> belum dibuat.
            </p>
            <p className="text-red-700 leading-relaxed">
              Barcode ini adalah kode sekat yang sah, namun belum terdaftar di database lokasi.
              Anda dapat membuatnya melalui halaman{' '}
              <Link
                href="/modul-b/lokasi"
                className="font-bold underline hover:text-red-950 transition-colors"
              >
                Map &amp; Sekat
              </Link>
              .
            </p>
          </div>
        </div>
      )}

      {/* Pesan Galat Umum */}
      {galatUmum && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-xs text-red-800 animate-in fade-in duration-150"
        >
          <AlertCircle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
          <p className="font-medium mt-0.5">{galatUmum}</p>
        </div>
      )}

      {/* Hasil Pencarian Teks */}
      {hasilCari !== null && (
        <section className="overflow-hidden rounded-xl border border-slate-200 bg-gradient-to-br from-slate-100 via-slate-50 to-white shadow-[0_16px_40px_-16px_rgba(15,23,42,0.18)]">
          <div className="border-b border-slate-100 px-5 py-4 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-bold text-slate-900">Hasil Pencarian</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Kata kunci: <span className="font-semibold text-slate-800">&quot;{kataKunciTerakhir}&quot;</span>
              </p>
            </div>
            <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-slate-100 text-slate-700">
              {hasilCari.length} ditemukan
            </span>
          </div>

          {hasilCari.length === 0 ? (
            <div className="p-8 text-center text-slate-500 space-y-2">
              <Info className="mx-auto h-8 w-8 text-slate-400" />
              <p className="text-xs font-semibold text-slate-700">
                Tidak ada surat yang cocok
              </p>
              <p className="text-[11px] text-slate-400 max-w-sm mx-auto">
                Tidak ditemukan arsip surat dengan nomor register, nomor surat, nama, atau NIK{' '}
                <strong className="text-slate-700">&quot;{kataKunciTerakhir}&quot;</strong>.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-100 bg-slate-50/80 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <tr>
                    <th scope="col" className="px-4 py-3">No. Register</th>
                    <th scope="col" className="px-4 py-3">Jenis Surat</th>
                    <th scope="col" className="px-4 py-3">Pemohon</th>
                    <th scope="col" className="px-4 py-3">Tanggal</th>
                    <th scope="col" className="px-4 py-3">Lokasi Fisik</th>
                    <th scope="col" className="px-4 py-3">Status</th>
                    <th scope="col" className="px-4 py-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-700">
                  {hasilCari.map((item) => {
                    const badge = BADGE_STATUS[item.status] ?? BADGE_STATUS.tersedia

                    return (
                      <tr key={item.id} className="hover:bg-slate-50/60 transition-colors">
                        <td className="px-4 py-3 whitespace-nowrap">
                          <Link
                            href={`/modul-b/arsip/${item.id}`}
                            className="font-mono font-bold text-emerald-700 hover:underline"
                          >
                            {item.nomor_register || '-'}
                          </Link>
                          {item.nomor && (
                            <span className="block text-[11px] text-slate-400">
                              {item.nomor}
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <span className="font-medium text-slate-800">
                            {item.jenis_nama || 'Surat Pelayanan'}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <span className="block font-semibold text-slate-900">
                            {item.nama_pemohon || '-'}
                          </span>
                          {item.nik_pemohon && (
                            <span className="block font-mono text-[11px] text-slate-400">
                              {item.nik_pemohon}
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap text-slate-600">
                          {formatTanggal(item.tanggal)}
                        </td>
                        <td className="px-4 py-3">
                          {item.lokasi ? (
                            <Link
                              href={`/modul-b/lokasi/${item.lokasi.id}`}
                              className="inline-flex items-center gap-1 text-slate-700 hover:text-emerald-700 font-medium"
                              title="Buka detail sekat"
                            >
                              <MapPin className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                              <span className="truncate max-w-[180px]">
                                {labelLokasi(item.lokasi)}
                              </span>
                              <span className="font-mono font-bold text-[10px] text-emerald-700 bg-emerald-50 border border-emerald-200 px-1 rounded">
                                {item.lokasi.kode}
                              </span>
                            </Link>
                          ) : (
                            <span className="inline-flex items-center rounded bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-500 border border-slate-200">
                              Belum diarsipkan
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          <span
                            className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-semibold border ${badge.kelas}`}
                          >
                            {badge.label}
                          </span>
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap text-right">
                          <Link
                            href={`/modul-b/arsip/${item.id}`}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 hover:text-emerald-700 text-xs font-medium shadow-xs transition-colors"
                          >
                            <FileText className="h-3.5 w-3.5 text-emerald-600" />
                            <span>Buka</span>
                            <ExternalLink className="h-3 w-3 text-slate-400" />
                          </Link>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}
    </div>
  )
}

export default function ScanPage() {
  return (
    <div className="p-8 space-y-6">
      <PageHeader
        accent="emerald"
        icon={ScanBarcode}
        title="Scan / Cari Arsip"
        description="Gunakan scanner USB untuk membaca barcode sekat atau nomor register, atau ketik kata kunci pencarian."
      />

      <Suspense
        fallback={
          <div className="flex items-center justify-center rounded-xl border border-slate-200 bg-gradient-to-br from-slate-100 via-slate-50 to-white p-12">
            <RefreshCw className="h-6 w-6 animate-spin text-emerald-600" />
          </div>
        }
      >
        <FormScanDanCari />
      </Suspense>
    </div>
  )
}
