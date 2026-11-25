'use client'

import { useRef, useState } from 'react'
import type { ChangeEvent, DragEvent } from 'react'
import {
  AlertCircle,
  CheckCircle2,
  FileText,
  RefreshCw,
  Upload,
} from 'lucide-react'
import { createClient } from '@/utils/supabase/client'

/** Batas ukuran berkas, sama dengan batas bucket `arsip-dokumen`. */
const MAKS_UKURAN = 10 * 1024 * 1024

const BUCKET = 'arsip-dokumen'

const TIPE_DIIZINKAN = new Map<string, string>([
  ['pdf', 'application/pdf'],
  ['jpg', 'image/jpeg'],
  ['jpeg', 'image/jpeg'],
  ['png', 'image/png'],
])

/** Data berkas yang sudah terunggah ke storage, siap dicatat server action. */
export type BerkasSiapDicatat = {
  documentId: string
  path: string
  namaAsli: string
  mime: string
  ukuran: number
}

export type HasilCatatBerkas = {
  ok: boolean
  pesan?: string
}

type StatusBerkas = 'menunggu' | 'mengunggah' | 'mencatat' | 'berhasil' | 'gagal'

type ItemBerkas = {
  id: string
  file: File
  nama: string
  ukuran: number
  status: StatusBerkas
  pesan?: string
}

/** Ambil MIME dari `file.type`, atau tebak dari ekstensi bila browser kosong. */
function tipeMime(file: File): string {
  const tipe = file.type.toLowerCase()

  if (tipe === 'application/pdf' || tipe === 'image/png') return tipe
  if (tipe === 'image/jpeg' || tipe === 'image/jpg') return 'image/jpeg'

  const ekstensi = file.name.split('.').pop()?.toLowerCase() ?? ''
  return TIPE_DIIZINKAN.get(ekstensi) ?? ''
}

/** Nama aman untuk path storage: huruf/angka/titik/strip, maksimal 80 karakter. */
function buatNamaAman(nama: string): string {
  const bersih = nama
    .trim()
    .replace(/[^A-Za-z0-9.-]+/g, '-')
    .replace(/-{2,}/g, '-')
    .replace(/^[-.]+/, '')
    .replace(/[-.]+$/, '')
    .slice(0, 80)

  return bersih || 'berkas'
}

/** UUID untuk nama objek; fallback untuk browser tanpa `crypto.randomUUID`. */
function buatIdUnik(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`
}

function formatUkuran(byte: number): string {
  if (byte >= 1024 * 1024) {
    return `${(byte / (1024 * 1024)).toFixed(1)} MB`
  }
  if (byte >= 1024) {
    return `${Math.ceil(byte / 1024)} KB`
  }
  return `${byte} B`
}

function validasiBerkas(file: File): string | null {
  if (!tipeMime(file)) {
    return 'Tipe berkas tidak didukung. Gunakan PDF, JPG, atau PNG.'
  }
  if (file.size > MAKS_UKURAN) {
    return 'Ukuran berkas melebihi batas 10 MB.'
  }
  if (file.size === 0) {
    return 'Berkas kosong (0 byte) tidak bisa diunggah.'
  }
  return null
}

/** Ubah pesan galat storage menjadi kalimat yang bisa ditindaklanjuti. */
function pesanGalatUnggah(pesan: string): string {
  const teks = pesan.toLowerCase()

  if (teks.includes('bucket not found')) {
    return 'Bucket arsip-dokumen belum dibuat. Jalankan modul-b.sql di Supabase.'
  }
  if (teks.includes('maximum allowed size') || teks.includes('too large')) {
    return 'Berkas ditolak penyimpanan karena melebihi batas 10 MB.'
  }
  if (teks.includes('mime type')) {
    return 'Tipe berkas ditolak penyimpanan. Gunakan PDF, JPG, atau PNG.'
  }
  if (teks.includes('row-level security') || teks.includes('unauthorized')) {
    return 'Sesi login tidak punya izin mengunggah. Coba login ulang lalu ulangi.'
  }

  return `Gagal mengunggah berkas: ${pesan}`
}

const LABEL_STATUS: Record<StatusBerkas, string> = {
  menunggu: 'Menunggu',
  mengunggah: 'Mengunggah...',
  mencatat: 'Mencatat metadata...',
  berhasil: 'Tersimpan',
  gagal: 'Gagal',
}

export default function UploadBerkas({
  documentId,
  tahun,
  onTercatat,
  disabled = false,
}: {
  documentId: string
  /** Tahun untuk prefiks path storage; bawaan tahun berjalan. */
  tahun?: number
  /**
   * Panggil server action `catatBerkas` di sini. Bila hasilnya `ok: false`
   * atau melempar galat, komponen menghapus objek yang telanjur diunggah
   * supaya tidak ada berkas yatim.
   */
  onTercatat: (
    berkas: BerkasSiapDicatat
  ) => Promise<HasilCatatBerkas | void> | HasilCatatBerkas | void
  disabled?: boolean
}) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [daftar, setDaftar] = useState<ItemBerkas[]>([])
  const [dragAktif, setDragAktif] = useState(false)
  const [sedangProses, setSedangProses] = useState(false)

  const tahunPath =
    typeof tahun === 'number' && Number.isInteger(tahun) && tahun > 0
      ? tahun
      : new Date().getFullYear()

  function perbarui(id: string, perubahan: Partial<ItemBerkas>) {
    setDaftar((lama) =>
      lama.map((item) => (item.id === id ? { ...item, ...perubahan } : item))
    )
  }

  async function hapusObjek(path: string): Promise<boolean> {
    const supabase = createClient()
    const { error } = await supabase.storage.from(BUCKET).remove([path])

    if (error) {
      console.error('Gagal menghapus berkas yatim:', error.message)
      return false
    }
    return true
  }

  async function unggahSatu(item: ItemBerkas) {
    const supabase = createClient()
    const mime = tipeMime(item.file)
    const path = `${tahunPath}/${documentId}/${buatIdUnik()}-${buatNamaAman(item.nama)}`

    perbarui(item.id, { status: 'mengunggah', pesan: undefined })

    const { error: galatUnggah } = await supabase.storage
      .from(BUCKET)
      .upload(path, item.file, { contentType: mime, upsert: false })

    if (galatUnggah) {
      perbarui(item.id, {
        status: 'gagal',
        pesan: pesanGalatUnggah(galatUnggah.message),
      })
      return
    }

    perbarui(item.id, { status: 'mencatat' })

    let hasil: HasilCatatBerkas | void

    try {
      hasil = await onTercatat({
        documentId,
        path,
        namaAsli: item.nama,
        mime,
        ukuran: item.ukuran,
      })
    } catch (err) {
      console.error('Gagal mencatat metadata berkas:', err)
      const terhapus = await hapusObjek(path)
      perbarui(item.id, {
        status: 'gagal',
        pesan: terhapus
          ? 'Berkas gagal dicatat, berkas yang telanjur diunggah sudah dihapus. Coba lagi.'
          : 'Berkas gagal dicatat dan berkas yatim gagal dihapus. Hubungi admin.',
      })
      return
    }

    if (hasil && hasil.ok === false) {
      const terhapus = await hapusObjek(path)
      const alasan = hasil.pesan || 'Berkas gagal dicatat.'
      perbarui(item.id, {
        status: 'gagal',
        pesan: terhapus
          ? `${alasan} Berkas yang telanjur diunggah sudah dihapus.`
          : `${alasan} Berkas yang telanjur diunggah gagal dihapus; hubungi admin.`,
      })
      return
    }

    perbarui(item.id, { status: 'berhasil', pesan: undefined })
  }

  async function prosesBerkas(files: File[]) {
    if (files.length === 0 || disabled || sedangProses) return

    const baru: ItemBerkas[] = files.map((file) => {
      const galat = validasiBerkas(file)
      return {
        id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
        file,
        nama: file.name,
        ukuran: file.size,
        status: galat ? 'gagal' : 'menunggu',
        pesan: galat ?? undefined,
      }
    })

    setDaftar((lama) => [...lama, ...baru])
    setSedangProses(true)

    try {
      for (const item of baru) {
        if (item.status === 'gagal') continue

        try {
          await unggahSatu(item)
        } catch (err) {
          console.error('Galat tak terduga saat mengunggah berkas:', err)
          perbarui(item.id, {
            status: 'gagal',
            pesan: 'Terjadi galat tak terduga saat mengunggah. Periksa koneksi lalu coba lagi.',
          })
        }
      }
    } finally {
      setSedangProses(false)
    }
  }

  function pilihBerkas(e: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? [])
    e.target.value = ''
    void prosesBerkas(files)
  }

  function lepasBerkas(e: DragEvent<HTMLDivElement>) {
    e.preventDefault()
    setDragAktif(false)
    if (disabled || sedangProses) return
    void prosesBerkas(Array.from(e.dataTransfer.files ?? []))
  }

  const nonaktif = disabled || sedangProses

  return (
    <div className="space-y-3">
      <div
        onDragOver={(e) => {
          e.preventDefault()
          if (!nonaktif) setDragAktif(true)
        }}
        onDragLeave={() => setDragAktif(false)}
        onDrop={lepasBerkas}
        className={`rounded-xl border border-dashed px-5 py-6 text-center transition-colors ${
          dragAktif
            ? 'border-emerald-500 bg-emerald-50'
            : 'border-slate-300 bg-slate-50/60'
        } ${nonaktif ? 'opacity-70' : ''}`}
      >
        <Upload className="mx-auto h-6 w-6 text-emerald-600" />
        <p className="mt-2 text-xs font-semibold text-slate-700">
          Tarik dan lepas berkas ke sini
        </p>
        <p className="mt-0.5 text-[11px] text-slate-500">
          PDF, JPG, atau PNG · maksimal 10 MB per berkas
        </p>

        <input
          ref={inputRef}
          type="file"
          accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
          multiple
          disabled={nonaktif}
          onChange={pilihBerkas}
          className="sr-only"
          aria-label="Pilih berkas surat"
        />

        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          disabled={nonaktif}
          className="mt-3 inline-flex items-center gap-2 px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-semibold shadow-sm transition-all disabled:cursor-not-allowed disabled:opacity-70"
        >
          {sedangProses ? (
            <RefreshCw className="h-4 w-4 animate-spin" />
          ) : (
            <Upload className="h-4 w-4" />
          )}
          {sedangProses ? 'Mengunggah...' : 'Pilih berkas'}
        </button>
      </div>

      {daftar.length > 0 && (
        <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white">
          {daftar.map((item) => {
            const sedangBerjalan =
              item.status === 'mengunggah' || item.status === 'mencatat'

            return (
              <li key={item.id} className="px-4 py-3">
                <div className="flex items-start gap-3">
                  <FileText className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />

                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-semibold text-slate-800">
                      {item.nama}
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-500">
                      {formatUkuran(item.ukuran)} ·{' '}
                      <span
                        className={
                          item.status === 'gagal'
                            ? 'font-medium text-red-600'
                            : item.status === 'berhasil'
                              ? 'font-medium text-emerald-700'
                              : 'text-slate-500'
                        }
                      >
                        {LABEL_STATUS[item.status]}
                      </span>
                    </p>

                    {sedangBerjalan && (
                      <div className="mt-1.5 h-1 w-full overflow-hidden rounded-full bg-slate-100">
                        <div className="h-full w-1/2 animate-pulse rounded-full bg-emerald-500" />
                      </div>
                    )}

                    {item.pesan && (
                      <p
                        className={`mt-1.5 flex items-start gap-1.5 text-[11px] ${
                          item.status === 'gagal' ? 'text-red-600' : 'text-slate-500'
                        }`}
                      >
                        <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                        <span>{item.pesan}</span>
                      </p>
                    )}
                  </div>

                  <span className="mt-0.5 shrink-0">
                    {item.status === 'berhasil' ? (
                      <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                    ) : item.status === 'gagal' ? (
                      <AlertCircle className="h-4 w-4 text-red-500" />
                    ) : sedangBerjalan ? (
                      <RefreshCw className="h-4 w-4 animate-spin text-emerald-600" />
                    ) : null}
                  </span>
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
