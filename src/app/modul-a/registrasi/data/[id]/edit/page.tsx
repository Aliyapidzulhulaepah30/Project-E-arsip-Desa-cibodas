'use client'

import { useState, useEffect, useRef } from 'react'
import { useParams, useRouter } from 'next/navigation'
import Link from 'next/link'
import { createClient } from '@/utils/supabase/client'
import { getSkType, type SkTypeConfig, type FieldConfig } from '@/lib/sk-types'
import { namaHari, jamSekarang } from '@/lib/tanggal-hari'
import { cariPendudukByNama, isFieldNama, isianDariPenduduk, type PendudukCocok } from '@/lib/cari-penduduk'
import { PETA_KOLOM_PENDUDUK } from '@/lib/penduduk-kolom'
import { alamatLengkap } from '@/lib/surat-format'
import { periksaKelengkapan } from '@/lib/kelengkapan-surat'
import { useFeedback } from '@/components/ui/Feedback'
import {
  ArrowLeft,
  Save,
  RefreshCw,
  CheckCircle2,
  Clock,
  FileCheck,
  Pencil,
  Eye,
  FileText,
  ListFilter,
  ShieldCheck,
  FileX,
  type LucideIcon,
} from 'lucide-react'

interface DokumenInduk {
  id: string
  nomor_register: string | null
  nomor: string | null
  tanggal: string | null
  penandatangan_jabatan?: string | null
  penandatangan_nama: string | null
  penandatangan_nipd: string | null
  registration_status: string
  document_types: { name: string; code: string } | null
}

type StatusValue = 'belum_lengkap' | 'lengkap' | 'terverifikasi'

interface StatusOption {
  value: StatusValue
  label: string
  desc: string
  icon: LucideIcon
  // Kelas ditulis utuh (bukan dirakit) supaya terdeteksi oleh Tailwind
  active: string
  iconActive: string
  badge: string
}

const STATUS_OPTIONS: StatusOption[] = [
  {
    value: 'belum_lengkap',
    label: 'Belum Lengkap',
    desc: 'Berkas perlu direvisi atau dilengkapi',
    icon: Clock,
    active: 'border-amber-500 bg-amber-50 ring-4 ring-amber-500/15',
    iconActive: 'bg-amber-500 text-white',
    badge: 'border-amber-200 bg-amber-50 text-amber-700',
  },
  {
    value: 'lengkap',
    label: 'Lengkap',
    desc: 'Siap dicetak dan diproses',
    icon: CheckCircle2,
    active: 'border-blue-500 bg-blue-50 ring-4 ring-blue-500/15',
    iconActive: 'bg-blue-600 text-white',
    badge: 'border-blue-200 bg-blue-50 text-blue-700',
  },
  {
    value: 'terverifikasi',
    label: 'Terverifikasi',
    desc: 'Disetujui Kades / Sekdes',
    icon: FileCheck,
    active: 'border-emerald-500 bg-emerald-50 ring-4 ring-emerald-500/15',
    iconActive: 'bg-emerald-600 text-white',
    badge: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  },
]

// Status lama `menunggu_pengarsipan` diperlakukan sama seperti `lengkap`
function normalisasiStatus(status: string): string {
  return status === 'menunggu_pengarsipan' ? 'lengkap' : status
}

// Input selalu terang (tanpa varian dark:) agar tidak berubah gelap di tema gelap
// Ukuran & gaya disamakan untuk semua field (h-11, rounded-xl, aksen brand)
const inputClass =
  '[color-scheme:light] w-full h-11 px-3.5 bg-white border border-slate-200 rounded-xl text-sm text-slate-800 placeholder:text-slate-400 transition-colors focus:border-brand-500 focus:outline-none focus:ring-4 focus:ring-brand-500/15'

const labelClass = 'mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500'

// Batas waktu permintaan ke server, supaya halaman tidak menunggu selamanya
const BATAS_WAKTU_MS = 15000

function denganBatasWaktu<T>(janji: PromiseLike<T>, ms = BATAS_WAKTU_MS): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(
      () =>
        reject(
          new Error(
            'Server tidak merespons (waktu habis). Periksa koneksi internet atau status project Supabase.'
          )
        ),
      ms
    )
    Promise.resolve(janji).then(
      (nilai) => {
        clearTimeout(timer)
        resolve(nilai)
      },
      (err) => {
        clearTimeout(timer)
        reject(err)
      }
    )
  })
}

// Nilai kolom database -> teks untuk input (tanggal dipotong ke YYYY-MM-DD)
function keTeks(nilai: unknown, field: FieldConfig): string {
  if (nilai === undefined || nilai === null) return ''
  const teks = String(nilai)
  if (field.type === 'date') return teks.slice(0, 10)
  if (field.type === 'time') return teks.slice(0, 5)
  return teks
}

function SectionHeading({
  icon: Icon,
  title,
  description,
}: {
  icon: LucideIcon
  title: string
  description?: string
}) {
  return (
    <div className="flex items-center gap-3">
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
        <Icon className="h-[18px] w-[18px]" />
      </span>
      <div className="min-w-0">
        <h2 className="text-base font-bold leading-tight text-slate-900">{title}</h2>
        {description && <p className="mt-0.5 text-sm text-slate-500">{description}</p>}
      </div>
    </div>
  )
}

function FieldInput({
  field,
  value,
  onChange,
}: {
  field: FieldConfig
  value: string
  onChange: (nilai: string) => void
}) {
  const id = `field-${field.name}`
  return (
    <div className={field.type === 'textarea' ? 'sm:col-span-2' : ''}>
      <label htmlFor={id} className={labelClass}>
        {field.label} {field.required && <span className="text-red-500">*</span>}
      </label>

      {field.type === 'textarea' ? (
        <textarea
          id={id}
          rows={4}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          required={field.required}
          placeholder={field.placeholder ?? `Masukkan ${field.label.toLowerCase()}...`}
          className={`${inputClass} h-auto resize-y py-2.5 leading-relaxed`}
        />
      ) : field.type === 'select' ? (
        <select
          id={id}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          required={field.required}
          className={inputClass}
        >
          <option value="">-- Pilih {field.label} --</option>
          {field.options?.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
      ) : (
        <input
          id={id}
          type={field.type || 'text'}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          required={field.name === 'nomor' ? false : field.required}
          readOnly={field.auto === 'hari' || field.name === 'nomor'}
          placeholder={
            field.name === 'nomor'
              ? 'Nomor dibuat otomatis oleh sistem'
              : field.auto === 'hari'
                ? 'Terisi otomatis dari tanggal'
                : field.placeholder ?? `Masukkan ${field.label.toLowerCase()}...`
          }
          className={
            field.auto === 'hari' || field.name === 'nomor'
              ? `${inputClass} cursor-not-allowed bg-slate-100 font-mono text-slate-600 focus:border-slate-200 focus:ring-0`
              : inputClass
          }
        />
      )}
    </div>
  )
}

export default function EditSuratPage() {
  const params = useParams()
  const router = useRouter()
  const { toast } = useFeedback()
  const idDokumen = params.id

  const [loading, setLoading] = useState(true)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [notFound, setNotFound] = useState(false)
  // Pesan error asli saat gagal memuat (jaringan, hak akses, server, dll.)
  const [loadError, setLoadError] = useState<string | null>(null)
  // Dinaikkan saat tombol "Coba lagi" ditekan untuk memuat ulang data
  const [reloadKey, setReloadKey] = useState(0)

  // Info dokumen (hanya untuk header halaman)
  const [noSurat, setNoSurat] = useState('')
  const [namaJenis, setNamaJenis] = useState('')

  // Konfigurasi jenis surat: daftar field yang tampil di form
  const [skConfig, setSkConfig] = useState<SkTypeConfig | undefined>(undefined)
  // Kolom yang benar-benar ada di baris tabel detail (null bila baris tidak ada)
  const [kolomDetail, setKolomDetail] = useState<string[] | null>(null)
  // Kolom yang benar-benar ada di tabel documents (untuk cek kolom baru)
  const [kolomHeader, setKolomHeader] = useState<string[] | null>(null)

  // State formulir: semua field (header + detail) disimpan per nama kolom
  const [values, setValues] = useState<Record<string, string>>({})
  // Persetujuan terverifikasi (manual). Status lengkap/belum dihitung otomatis
  // dari kelengkapan isian formulir.
  const [diverifikasi, setDiverifikasi] = useState(false)
  // Salinan nilai awal (saat dimuat) untuk membuat catatan perubahan
  const [awal, setAwal] = useState<{ values: Record<string, string>; status: string } | null>(null)

  const timerCariPenduduk = useRef<ReturnType<typeof setTimeout> | null>(null)
  // Nomor urut pencarian: hasil yang sudah usang (dari ketikan lama) dibuang.
  const urutanCariPenduduk = useRef(0)
  // Daftar kandidat bila ada nama penduduk yang sama (NIK berbeda)
  const [pilihanPenduduk, setPilihanPenduduk] = useState<PendudukCocok[] | null>(null)

  useEffect(() => {
    return () => {
      if (timerCariPenduduk.current) clearTimeout(timerCariPenduduk.current)
      urutanCariPenduduk.current++
    }
  }, [])

  const setNilai = (nama: string, nilai: string) => {
    // Isi otomatis NIK & No. KK dari Data Penduduk saat nama warga diketik.
    if (isFieldNama(nama)) {
      if (timerCariPenduduk.current) clearTimeout(timerCariPenduduk.current)
      setPilihanPenduduk(null)
      const fields = skConfig?.fields ?? []
      const urutan = ++urutanCariPenduduk.current
      const teksDicari = nilai
      timerCariPenduduk.current = setTimeout(async () => {
        const daftar = await cariPendudukByNama(teksDicari)
        // Abaikan hasil lama bila nama sudah berubah lagi.
        if (urutan !== urutanCariPenduduk.current) return
        if (daftar.length === 0) return
        if (daftar.length === 1) {
          const isian = isianDariPenduduk(fields, daftar[0])
          setValues((prev) => ({ ...prev, ...isian }))
          return
        }
        // Nama kembar: jangan pakai NIK warga pertama. Kosongkan isian
        // penduduk yang mungkin sudah terisi, lalu minta pilih yang sesuai.
        setValues((prev) => {
          const next = { ...prev }
          for (const f of fields) {
            if (f.name === nama) continue
            if (f.name in PETA_KOLOM_PENDUDUK) next[f.name] = ''
          }
          return next
        })
        setPilihanPenduduk(daftar)
      }, 450)
    }

    setValues((prev) => {
      const next = { ...prev, [nama]: nilai }
      // Isian otomatis: hari lahir / hari kematian dihitung dari tanggalnya,
      // pukul lahir diisi jam sekarang bila kosong.
      const petaHari: [string, string][] = [
        ['tanggal_lahir', 'hari_lahir'],
        ['tanggal_kematian', 'hari_kematian'],
      ]
      for (const [sumber, tujuan] of petaHari) {
        if (
          nama === sumber &&
          skConfig?.fields.some((f) => f.name === tujuan && f.auto === 'hari')
        ) {
          next[tujuan] = namaHari(nilai)
        }
      }
      if (
        nama === 'tanggal_lahir' &&
        skConfig?.fields.some((f) => f.auto === 'pukul') &&
        !next.pukul_lahir
      ) {
        next.pukul_lahir = jamSekarang()
      }
      return next
    })
  }

  // FUNGSI UTAMA PENARIKAN DATA LANGSUNG DI DALAM USEEFFECT (BEBAS ERROR REACT HOOKS)
  useEffect(() => {
    let isMounted = true

    const fetchEditData = async () => {
      try {
        const supabase = createClient()
        const { data: docData, error } = await denganBatasWaktu(
          supabase
            .from('documents')
            // select('*') supaya form tetap bisa dibuka walau kolom baru
            // (penanda tangan) belum ditambahkan ke database.
            .select(`
              *,
              document_types (
                name,
                code
              )
            `)
            .eq('id', idDokumen)
            .single()
        )

        if (error) {
          // PGRST116 = tidak ada baris yang cocok; selain itu adalah error sungguhan
          if (isMounted) {
            if (error.code === 'PGRST116') setNotFound(true)
            else setLoadError(error.message)
          }
          return
        }
        if (!docData) {
          if (isMounted) setNotFound(true)
          return
        }

        const doc = docData as unknown as DokumenInduk
        const cfg = getSkType(doc.document_types?.code ?? '')

        // Seluruh isian surat ada di tabel detail jenis suratnya.
        let detail: Record<string, unknown> | null = null
        if (cfg) {
          const { data: detailData, error: detailErr } = await denganBatasWaktu(
            supabase
              .from(cfg.detailTable)
              .select('*')
              .eq('document_id', doc.id)
              .maybeSingle()
          )
          if (detailErr) {
            if (isMounted) setLoadError(`Gagal memuat rincian isian surat: ${detailErr.message}`)
            return
          }
          if (detailData) detail = detailData as Record<string, unknown>
        }

        if (isMounted) {
          // Isi awal setiap field dari sumbernya: tabel induk (header) atau tabel detail
          const nilaiAwal: Record<string, string> = {}
          for (const f of cfg?.fields ?? []) {
            const sumber = f.table === 'header' ? (doc as unknown as Record<string, unknown>) : detail
            nilaiAwal[f.name] = keTeks(sumber?.[f.name], f)
          }
          // Data lama: nomor surat mungkin baru tersimpan di nomor_register
          if (cfg?.fields.some((f) => f.name === 'nomor') && !nilaiAwal.nomor) {
            nilaiAwal.nomor = doc.nomor_register ?? ''
          }

          setNoSurat(doc.nomor ?? doc.nomor_register ?? '')
          setNamaJenis(doc.document_types?.name ?? '')
          setSkConfig(cfg)
          setKolomHeader(Object.keys(doc as unknown as Record<string, unknown>))
          setKolomDetail(detail ? Object.keys(detail) : null)
          const statusAwal = normalisasiStatus(doc.registration_status || 'belum_lengkap')
          setValues(nilaiAwal)
          setDiverifikasi(statusAwal === 'terverifikasi')
          setAwal({ values: nilaiAwal, status: statusAwal })
        }
      } catch (err) {
        console.error('Error fetching edit data:', err)
        if (isMounted) {
          setLoadError(err instanceof Error ? err.message : 'Terjadi kesalahan saat memuat data.')
        }
      } finally {
        if (isMounted) {
          setLoading(false)
        }
      }
    }

    if (idDokumen) {
      fetchEditData()
    }

    return () => {
      isMounted = false
    }
  }, [idDokumen, reloadKey])

  const handleCobaLagi = () => {
    setLoadError(null)
    setNotFound(false)
    setLoading(true)
    setReloadKey((k) => k + 1)
  }

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsSubmitting(true)

    try {
      const supabase = createClient()

      // Ubah teks input -> nilai kolom (kosong = null, angka = number)
      const keNilai = (f: FieldConfig): string | number | null => {
        const teks = values[f.name] ?? ''
        if (teks === '') return null
        if (f.type === 'number') {
          const angka = Number(teks)
          return Number.isNaN(angka) ? null : angka
        }
        return teks
      }

      // 1. Kolom milik tabel induk `documents` (nomor, tanggal, penanda tangan) + status
      const payloadHeader: Record<string, string | number | null> = {}
      for (const f of skConfig?.fields ?? []) {
        if (f.table !== 'header') continue
        // Nomor surat dibuat otomatis dan tidak boleh diubah dari form edit.
        if (f.name === 'nomor' || f.name === 'nomor_register') continue
        const teks = values[f.name] ?? ''
        // Kolom baru yang belum ada di database: jangan kirim (gagal), beri tahu pengguna
        if (kolomHeader && !kolomHeader.includes(f.name)) {
          if (teks !== '') {
            toast(
              'error',
              'Kolom database belum tersedia',
              `Kolom "${f.label}" belum ada di tabel documents. Jalankan ulang supabase/schema.sql di Supabase, lalu coba lagi.`
            )
            return
          }
          continue
        }
        payloadHeader[f.name] = keNilai(f)
      }
      // Status mengikuti kelengkapan isian: lengkap bila semua kolom
      // terisi, belum_lengkap bila masih ada yang kosong. Terverifikasi tetap
      // pilihan manual dan hanya berlaku saat isian sudah lengkap.
      const { status: statusOtomatis } = periksaKelengkapan(skConfig, values)
      const statusSimpan =
        diverifikasi && statusOtomatis === 'lengkap' ? 'terverifikasi' : statusOtomatis

      const { error } = await supabase
        .from('documents')
        .update({
          ...payloadHeader,
          registration_status: statusSimpan,
          updated_at: new Date().toISOString(),
        })
        .eq('id', idDokumen)

      if (error) {
        toast('error', 'Gagal menyimpan perubahan', error.message)
        return
      }

      // 2. Seluruh isian detail disimpan ke tabel detail jenis suratnya.
      //    Hanya kolom yang benar-benar ada di baris detail yang dikirim.
      if (skConfig && kolomDetail) {
        const payloadDetail: Record<string, string | number | null> = {}
        for (const f of skConfig.fields) {
          if (f.table === 'detail' && kolomDetail.includes(f.name)) {
            payloadDetail[f.name] = keNilai(f)
          }
        }

        if (Object.keys(payloadDetail).length > 0) {
          const { error: detailError } = await supabase
            .from(skConfig.detailTable)
            .update(payloadDetail)
            .eq('document_id', idDokumen)

          if (detailError) {
            toast('error', 'Gagal menyimpan rincian surat', detailError.message)
            return
          }
        }
      }

      // 3. Catat perubahan ke document_logs (siapa, kapan, apa yang berubah)
      const potong = (t: string) => (t.length > 40 ? t.slice(0, 40) + '…' : t) || '(kosong)'
      const label = (v: string) => STATUS_OPTIONS.find((o) => o.value === v)?.label ?? v
      const perubahan: string[] = []
      if (awal && awal.status !== statusSimpan) {
        perubahan.push(`Status: ${label(awal.status)} → ${label(statusSimpan)}`)
      }
      for (const f of skConfig?.fields ?? []) {
        const lama = awal?.values[f.name] ?? ''
        const baru = values[f.name] ?? ''
        if (lama !== baru) perubahan.push(`${f.label}: ${potong(lama)} → ${potong(baru)}`)
      }
      if (perubahan.length > 0) {
        const { data: auth } = await supabase.auth.getUser()
        const { error: logError } = await supabase.from('document_logs').insert({
          document_id: idDokumen,
          action: 'ubah',
          description: `${auth.user?.email ?? 'Staf'} mengubah — ${perubahan.join('; ')}`,
          performed_by: auth.user?.id ?? null,
        })
        if (logError) console.error('Gagal mencatat riwayat:', logError.message)
      }

      toast('success', 'Perubahan tersimpan', 'Data & status surat berhasil diperbarui.')
      router.push('/modul-a/registrasi/data')
      router.refresh()
    } catch (err) {
      console.error(err)
      toast('error', 'Terjadi kesalahan sistem', 'Perubahan belum tersimpan. Silakan coba lagi.')
    } finally {
      setIsSubmitting(false)
    }
  }

  if (loading) {
    return (
      <div className="flex min-h-[60vh] flex-col items-center justify-center gap-3 text-sm text-slate-500">
        <RefreshCw className="h-6 w-6 animate-spin text-brand-600" />
        <span>Memuat data verifikasi &amp; edit...</span>
      </div>
    )
  }

  if (loadError) {
    return (
      <div className="mx-auto flex min-h-[60vh] max-w-md flex-col items-center justify-center gap-4 px-4 text-center">
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-50 text-amber-600">
          <FileX className="h-6 w-6" />
        </div>
        <div>
          <h1 className="text-lg font-bold text-slate-900">Gagal memuat data surat</h1>
          <p className="mt-1 break-words text-sm text-slate-500">{loadError}</p>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-2.5">
          <button
            type="button"
            onClick={handleCobaLagi}
            className="inline-flex h-10 items-center gap-2 rounded-xl bg-brand-700 px-4 text-sm font-medium text-white shadow-sm transition-colors hover:bg-brand-800"
          >
            <RefreshCw className="h-4 w-4" /> Coba lagi
          </button>
          <Link
            href="/modul-a/registrasi/data"
            className="inline-flex h-10 items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 text-sm font-medium text-slate-700 shadow-sm transition-colors hover:bg-slate-50"
          >
            <ArrowLeft className="h-4 w-4" /> Kembali ke Data Surat
          </Link>
        </div>
      </div>
    )
  }

  if (notFound) {
    return (
      <div className="mx-auto flex min-h-[60vh] max-w-md flex-col items-center justify-center gap-4 px-4 text-center">
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-red-50 text-red-600">
          <FileX className="h-6 w-6" />
        </div>
        <div>
          <h1 className="text-lg font-bold text-slate-900">Data surat tidak ditemukan</h1>
          <p className="mt-1 text-sm text-slate-500">
            Surat yang ingin diedit tidak ada atau Anda tidak memiliki akses.
          </p>
        </div>
        <Link
          href="/modul-a/registrasi/data"
          className="inline-flex h-10 items-center gap-2 rounded-xl bg-brand-700 px-4 text-sm font-medium text-white shadow-sm transition-colors hover:bg-brand-800"
        >
          <ArrowLeft className="h-4 w-4" /> Kembali ke Data Surat
        </Link>
      </div>
    )
  }

  const hasilKelengkapan = periksaKelengkapan(skConfig, values)
  const statusOtomatis = hasilKelengkapan.status
  const statusAktif =
    diverifikasi && statusOtomatis === 'lengkap' ? 'terverifikasi' : statusOtomatis
  const statusInfo = STATUS_OPTIONS.find((o) => o.value === statusAktif)
  const fieldHeader = skConfig?.fields.filter((f) => f.table === 'header') ?? []
  const fieldDetail = skConfig?.fields.filter((f) => f.table === 'detail') ?? []

  return (
    <form onSubmit={handleUpdate} className="min-h-screen bg-slate-50 px-4 py-6 sm:px-6 md:py-8">
      <div className="mx-auto max-w-5xl space-y-5">
        {/* Bilah aksi */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            href="/modul-a/registrasi/data"
            className="inline-flex h-10 items-center gap-2 rounded-xl bg-brand-700 px-4 text-sm font-medium text-white shadow-sm transition-colors hover:bg-brand-800 active:bg-brand-900 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-500/30"
          >
            <ArrowLeft className="h-4 w-4" /> Kembali ke Data Surat
          </Link>

          <div className="flex items-center gap-2.5">
            {statusInfo && (
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold tracking-wide ${statusInfo.badge}`}
              >
                <statusInfo.icon className="h-3.5 w-3.5" />
                {statusInfo.label.toUpperCase()}
              </span>
            )}
            <Link
              href={`/modul-a/registrasi/data/${idDokumen}`}
              className="inline-flex h-10 items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 text-sm font-medium text-slate-700 shadow-sm transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-500/20"
            >
              <Eye className="h-4 w-4" /> Lihat Detail
            </Link>
          </div>
        </div>

        {/* Judul dokumen */}
        <header className="flex flex-col gap-4 rounded-2xl border border-brand-900/20 bg-gradient-to-br from-brand-800 via-brand-700 to-slate-500 px-6 py-5 text-white shadow-md shadow-brand-900/10 sm:flex-row sm:items-center sm:justify-between md:px-7">
          <div className="flex min-w-0 items-center gap-4">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-white/10 ring-1 ring-white/15">
              <Pencil className="h-6 w-6" />
            </span>
            <div className="min-w-0">
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-brand-200">
                Form Verifikasi &amp; Edit Surat
              </p>
              <h1 className="mt-1 truncate text-xl font-bold tracking-tight md:text-2xl">
                {namaJenis || 'Surat Pelayanan Desa'}
              </h1>
            </div>
          </div>

          <div className="shrink-0 rounded-xl border border-white/15 bg-white/10 px-5 py-3 sm:text-right">
            <p className="text-[11px] font-medium uppercase tracking-wider text-brand-200">
              No. Surat
            </p>
            <p className="mt-0.5 font-mono text-base font-bold md:text-lg">{noSurat || '-'}</p>
          </div>
        </header>

        {/* Kartu isi */}
        <article className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-card">
          {/* Bagian 1: status kelengkapan (otomatis) + verifikasi manual */}
          <section className="space-y-5 px-5 py-6 sm:px-6 md:px-7">
            <SectionHeading
              icon={ShieldCheck}
              title="Status Kelengkapan Dokumen"
              description="Status dihitung otomatis dari isian formulir: Lengkap bila semua kolom terisi, Belum Lengkap bila masih ada kolom yang kosong."
            />

            {statusInfo && (
              <div
                className={`flex flex-col gap-3 rounded-xl border p-4 sm:flex-row sm:items-start sm:justify-between ${statusInfo.badge}`}
              >
                <div className="flex items-start gap-3">
                  <span
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${statusInfo.iconActive}`}
                  >
                    <statusInfo.icon className="h-4 w-4" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-bold">{statusInfo.label}</p>
                    <p className="mt-0.5 text-xs leading-snug opacity-80">{statusInfo.desc}</p>
                    {hasilKelengkapan.kurang.length > 0 ? (
                      <p className="mt-1.5 text-xs leading-snug">
                        Kolom belum diisi:{' '}
                        <strong>{hasilKelengkapan.kurang.map((f) => f.label).join(', ')}</strong>
                      </p>
                    ) : (
                      <p className="mt-1.5 text-xs leading-snug">
                        Semua kolom sudah terisi.
                      </p>
                    )}
                  </div>
                </div>

                {statusOtomatis === 'lengkap' && (
                  <button
                    type="button"
                    onClick={() => setDiverifikasi((v) => !v)}
                    className={`inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-xl border px-4 text-xs font-semibold shadow-sm transition-colors ${
                      diverifikasi
                        ? 'border-emerald-300 bg-white text-emerald-700 hover:bg-emerald-50'
                        : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <FileCheck className="h-4 w-4" />
                    {diverifikasi ? 'Batalkan Verifikasi' : 'Tandai Terverifikasi'}
                  </button>
                )}
              </div>
            )}
          </section>

          {/* Bagian 2: data registrasi (tabel induk) */}
          {fieldHeader.length > 0 && (
            <section className="space-y-5 border-t border-slate-100 px-5 py-6 sm:px-6 md:px-7">
              <SectionHeading
                icon={FileText}
                title="Data Registrasi"
                description="Nomor surat, tanggal, dan penanda tangan."
              />
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                {fieldHeader.map((f) => (
                  <FieldInput
                    key={f.name}
                    field={f}
                    value={values[f.name] ?? ''}
                    onChange={(v) => setNilai(f.name, v)}
                  />
                ))}
              </div>
            </section>
          )}

          {/* Bagian 3: seluruh isian formulir sesuai jenis surat */}
          <section className="space-y-5 border-t border-slate-100 px-5 py-6 sm:px-6 md:px-7">
            <SectionHeading
              icon={ListFilter}
              title="Rincian Isian Formulir"
              description="Seluruh isian surat ini. Periksa dan perbaiki bagian yang keliru."
            />

            {pilihanPenduduk && (
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs">
                <p className="mb-2 font-semibold text-amber-800">
                  Ada {pilihanPenduduk.length} warga dengan nama sama. Pilih yang sesuai:
                </p>
                <div className="flex flex-col gap-1.5">
                  {pilihanPenduduk.map((w) => (
                    <button
                      key={w.nik}
                      type="button"
                      onClick={() => {
                        const fields = skConfig?.fields ?? []
                        setValues((prev) => ({ ...prev, ...isianDariPenduduk(fields, w) }))
                        setPilihanPenduduk(null)
                      }}
                      className="rounded-md border border-amber-300 bg-white px-2.5 py-1.5 text-left text-slate-700 hover:border-amber-500 hover:bg-amber-100"
                    >
                      <span className="font-semibold">{w.nama}</span>
                      <span className="mx-1.5 text-slate-400">•</span>
                      <span className="font-mono">NIK {w.nik}</span>
                      {w.alamat && (
                        <span className="ml-1.5 text-slate-500">
                          ({alamatLengkap(w.alamat, w.rt, w.rw)})
                        </span>
                      )}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {kolomDetail && fieldDetail.length > 0 ? (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                {fieldDetail.map((f) => (
                  <FieldInput
                    key={f.name}
                    field={f}
                    value={values[f.name] ?? ''}
                    onChange={(v) => setNilai(f.name, v)}
                  />
                ))}
              </div>
            ) : (
              <div className="rounded-xl border border-dashed border-slate-300 bg-white p-6 text-center text-sm text-slate-500">
                Rincian isian untuk surat ini tidak ditemukan, jadi tidak ada yang bisa diedit di bagian ini.
              </div>
            )}
          </section>
        </article>

        {/* Aksi simpan: tetap terlihat saat halaman panjang di-scroll */}
        <div className="sticky bottom-4 z-10 flex flex-col-reverse gap-3 rounded-2xl border border-slate-200 bg-white/95 p-3 shadow-card backdrop-blur sm:flex-row sm:items-center sm:justify-end">
          <Link
            href="/modul-a/registrasi/data"
            className="inline-flex h-11 items-center justify-center rounded-xl border border-slate-300 bg-white px-5 text-sm font-medium text-slate-700 shadow-sm transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-500/20"
          >
            Batal
          </Link>
          <button
            type="submit"
            disabled={isSubmitting}
            className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-brand-700 px-6 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-brand-800 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-500/30 disabled:cursor-not-allowed disabled:opacity-70"
          >
            {isSubmitting ? (
              <RefreshCw className="h-4 w-4 animate-spin" />
            ) : (
              <Save className="h-4 w-4" />
            )}
            {isSubmitting ? 'Menyimpan...' : 'Simpan Revisi'}
          </button>
        </div>
      </div>
    </form>
  )
}