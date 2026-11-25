'use client'

import { useEffect, useRef, useState } from 'react'
import {
  AlertCircle,
  Camera,
  RefreshCw,
  SwitchCamera,
  X,
} from 'lucide-react'
import {
  BrowserCodeReader,
  BrowserMultiFormatReader,
  type IScannerControls,
} from '@zxing/browser'

export type BarcodeScannerProps = {
  /** Callback saat barcode berhasil terdeteksi */
  onScan: (barcodeText: string) => void
  /** Callback saat pengguna menutup tampilan kamera */
  onTutup?: () => void
}

export default function BarcodeScanner({ onScan, onTutup }: BarcodeScannerProps) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const [sedangInisialisasi, setSedangInisialisasi] = useState(true)
  const [pesanGalat, setPesanGalat] = useState<string | null>(null)
  const [daftarKamera, setDaftarKamera] = useState<MediaDeviceInfo[]>([])
  const [idKameraTerpilih, setIdKameraTerpilih] = useState<string>('')

  // Ambil daftar perangkat kamera yang tersedia
  useEffect(() => {
    let aktif = true

    async function periksaPerangkat() {
      if (typeof window === 'undefined' || !navigator.mediaDevices?.enumerateDevices) {
        return
      }

      try {
        const perangkat = await BrowserCodeReader.listVideoInputDevices()
        if (aktif) {
          setDaftarKamera(perangkat)
          if (perangkat.length > 0 && !idKameraTerpilih) {
            // Pilih kamera belakang jika ada (biasanya memuat label 'back' atau 'environment')
            const kameraBelakang = perangkat.find((p) =>
              /back|rear|environment|belakang/i.test(p.label)
            )
            setIdKameraTerpilih(kameraBelakang ? kameraBelakang.deviceId : perangkat[0].deviceId)
          }
        }
      } catch (err) {
        console.error('Gagal membaca daftar kamera:', err)
      }
    }

    void periksaPerangkat()

    return () => {
      aktif = false
    }
  }, [idKameraTerpilih])

  // Inisialisasi dan jalankan scanner kamera
  useEffect(() => {
    let controls: IScannerControls | null = null
    let sudahPindai = false
    const videoEl = videoRef.current

    async function inisialisasiDanMulai() {
      // Cek ketersediaan mediaDevices (mis. jika bukan HTTPS di perangkat non-localhost)
      if (typeof window === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
        setPesanGalat(
          'Kamera membutuhkan koneksi aman (HTTPS) atau peramban ini tidak mendukung akses kamera.'
        )
        setSedangInisialisasi(false)
        return
      }

      if (!videoEl) return

      setSedangInisialisasi(true)
      setPesanGalat(null)

      const codeReader = new BrowserMultiFormatReader()

      const constraints: MediaStreamConstraints = {
        video: idKameraTerpilih
          ? { deviceId: { exact: idKameraTerpilih } }
          : { facingMode: { ideal: 'environment' } },
      }

      try {
        const c = await codeReader.decodeFromConstraints(constraints, videoEl, (result) => {
          if (result && !sudahPindai) {
            sudahPindai = true
            const hasilTeks = result.getText()
            onScan(hasilTeks)
          }
        })
        controls = c
        setSedangInisialisasi(false)
      } catch (err: unknown) {
        setSedangInisialisasi(false)
        const errorObj = err as Error | undefined
        const namaError = errorObj?.name ?? ''

        if (namaError === 'NotAllowedError' || namaError === 'PermissionDeniedError') {
          setPesanGalat(
            'Izin akses kamera ditolak. Harap izinkan akses kamera pada peramban Anda untuk memindai barcode.'
          )
        } else if (namaError === 'NotFoundError' || namaError === 'DevicesNotFoundError') {
          setPesanGalat('Tidak ada perangkat kamera yang terdeteksi pada perangkat ini.')
        } else if (namaError === 'NotReadableError' || namaError === 'TrackStartError') {
          setPesanGalat('Kamera sedang digunakan oleh aplikasi lain atau tidak dapat dimulai.')
        } else {
          setPesanGalat(
            `Gagal mengakses kamera: ${errorObj?.message ?? 'Terjadi kesalahan sistem'}`
          )
        }
      }
    }

    void inisialisasiDanMulai()

    // Bersihkan dan hentikan stream kamera saat unmount
    return () => {
      if (controls) {
        try {
          controls.stop()
        } catch {
          // Abaikan kesalahan saat menghentikan controls
        }
      }

      if (videoEl && videoEl.srcObject) {
        try {
          const stream = videoEl.srcObject as MediaStream
          stream.getTracks().forEach((track) => track.stop())
          videoEl.srcObject = null
        } catch {
          // Abaikan kesalahan penghentian track
        }
      }
    }
  }, [idKameraTerpilih, onScan])

  function gantiKamera() {
    if (daftarKamera.length <= 1) return
    const indeksSekarang = daftarKamera.findIndex((k) => k.deviceId === idKameraTerpilih)
    const indeksBerikutnya = (indeksSekarang + 1) % daftarKamera.length
    setIdKameraTerpilih(daftarKamera[indeksBerikutnya].deviceId)
  }

  return (
    <div className="relative overflow-hidden rounded-2xl border border-slate-800 bg-slate-900 text-white shadow-xl animate-in fade-in duration-200">
      {/* Header Pemindai Kamera */}
      <div className="flex items-center justify-between border-b border-slate-800 bg-slate-950/80 px-4 py-3">
        <div className="flex items-center gap-2">
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-500/20 text-emerald-400">
            <Camera className="h-4 w-4" />
          </div>
          <div>
            <h3 className="text-xs font-bold text-slate-100 sm:text-sm">
              Pemindai Kamera Barcode
            </h3>
            <p className="text-[11px] text-slate-400">
              Arahkan kamera ke barcode sekat atau kode surat
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          {daftarKamera.length > 1 && (
            <button
              type="button"
              onClick={gantiKamera}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1.5 text-xs font-medium text-slate-300 hover:bg-slate-700 hover:text-white transition-colors"
              title="Ganti kamera"
            >
              <SwitchCamera className="h-3.5 w-3.5 text-emerald-400" />
              <span className="hidden sm:inline">Ganti Kamera</span>
            </button>
          )}

          {onTutup && (
            <button
              type="button"
              onClick={onTutup}
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white transition-colors"
              title="Tutup kamera"
            >
              <X className="h-5 w-5" />
            </button>
          )}
        </div>
      </div>

      {/* Area Viewfinder Video */}
      <div className="relative flex min-h-[260px] sm:min-h-[320px] items-center justify-center bg-black">
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted
          className="h-64 sm:h-80 w-full object-cover"
        />

        {/* Overlay Kotak Bidik Pemindai */}
        {!pesanGalat && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center p-6">
            <div className="relative h-44 w-64 sm:h-52 sm:w-80 rounded-xl border-2 border-emerald-400/80 shadow-[0_0_0_9999px_rgba(0,0,0,0.5)]">
              {/* Garis sudut dekoratif */}
              <div className="absolute -top-1 -left-1 h-4 w-4 border-t-4 border-l-4 border-emerald-400" />
              <div className="absolute -top-1 -right-1 h-4 w-4 border-t-4 border-r-4 border-emerald-400" />
              <div className="absolute -bottom-1 -left-1 h-4 w-4 border-b-4 border-l-4 border-emerald-400" />
              <div className="absolute -bottom-1 -right-1 h-4 w-4 border-b-4 border-r-4 border-emerald-400" />

              {/* Garis laser animasi pemindai */}
              <div className="absolute inset-x-2 top-1/2 h-0.5 bg-emerald-400/90 shadow-[0_0_8px_#34d399] animate-pulse" />
            </div>
          </div>
        )}

        {/* Indikator Memuat */}
        {sedangInisialisasi && !pesanGalat && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-900/90 text-slate-300">
            <RefreshCw className="h-7 w-7 animate-spin text-emerald-400 mb-2" />
            <p className="text-xs font-medium">Menghubungkan ke kamera...</p>
          </div>
        )}

        {/* Tampilan Galat Kamera */}
        {pesanGalat && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-900/95 p-6 text-center">
            <AlertCircle className="h-8 w-8 text-red-400 mb-2" />
            <h4 className="text-sm font-bold text-red-200 mb-1">
              Tidak Dapat Mengakses Kamera
            </h4>
            <p className="text-xs text-slate-300 max-w-md leading-relaxed mb-4">
              {pesanGalat}
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setSedangInisialisasi(true)
                  setPesanGalat(null)
                  setIdKameraTerpilih((prev) => prev)
                }}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700 transition-colors"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                <span>Coba Lagi</span>
              </button>
              {onTutup && (
                <button
                  type="button"
                  onClick={onTutup}
                  className="rounded-lg border border-slate-700 bg-slate-800 px-3.5 py-2 text-xs font-semibold text-slate-300 hover:bg-slate-700 hover:text-white transition-colors"
                >
                  Gunakan Input Manual
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Footer Info Pemindai */}
      <div className="flex items-center justify-between border-t border-slate-800 bg-slate-950/80 px-4 py-2.5 text-[11px] text-slate-400">
        <span>
          Arahkan barcode sekat (mis. <span className="font-mono text-emerald-400">MSK-2026-03</span>) tepat ke tengah garis bidik.
        </span>
        {onTutup && (
          <button
            type="button"
            onClick={onTutup}
            className="text-slate-300 underline hover:text-white transition-colors ml-2"
          >
            Tutup
          </button>
        )}
      </div>
    </div>
  )
}
