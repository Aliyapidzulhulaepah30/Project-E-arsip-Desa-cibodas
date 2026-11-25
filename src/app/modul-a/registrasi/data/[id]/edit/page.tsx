'use client'

import { useState, useEffect } from 'react'
import { useParams, useRouter } from 'next/navigation'
import Link from 'next/link'
import { createClient } from '@/utils/supabase/client'
import { getSkType, type SkTypeConfig, type FieldConfig } from '@/lib/sk-types'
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
  Check,
  type LucideIcon,
} from 'lucide-react'

interface DokumenInduk {
  id: string
  nomor_register: string | null
  nomor: string | null
  tanggal: string | null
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
const inputClass =
  '[color-scheme:light] w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm text-slate-800 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600'

const labelClass = 'block text-xs font-semibold text-slate-700 mb-1.5'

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
  return field.type === 'date' ? teks.slice(0, 10) : teks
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
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
        <Icon className="h-[18px] w-[18px]" />
      </span>
      <div>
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
          rows={3}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          required={field.required}
          placeholder={`Masukkan ${field.label.toLowerCase()}...`}
          className={inputClass}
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
          required={field.required}
          placeholder={`Masukkan ${field.label.toLowerCase()}...`}
          className={inputClass}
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
  const [noRegistrasi, setNoRegistrasi] = useState('')
  const [namaJenis, setNamaJenis] = useState('')

  // Konfigurasi jenis surat: daftar field yang tampil di form
  const [skConfig, setSkConfig] = useState<SkTypeConfig | undefined>(undefined)
  // Kolom yang benar-benar ada di baris tabel detail (null bila baris tidak ada)
  const [kolomDetail, setKolomDetail] = useState<string[] | null>(null)

  // State formulir: semua field (header + detail) disimpan per nama kolom
  const [values, setValues] = useState<Record<string, string>>({})
  const [status, setStatus] = useState('lengkap')
  // Salinan nilai awal (saat dimuat) untuk membuat catatan perubahan
  const [awal, setAwal] = useState<{ values: Record<string, string>; status: string } | null>(null)

  const setNilai = (nama: string, nilai: string) =>
    setValues((prev) => ({ ...prev, [nama]: nilai }))

  // FUNGSI UTAMA PENARIKAN DATA LANGSUNG DI DALAM USEEFFECT (BEBAS ERROR REACT HOOKS)
  useEffect(() => {
    let isMounted = true

    const fetchEditData = async () => {
      try {
        const supabase = createClient()
        const { data: docData, error } = await denganBatasWaktu(
          supabase
            .from('documents')
            .select(`
              id,
              nomor_register,
              nomor,
              tanggal,
              registration_status,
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

          setNoRegistrasi(doc.nomor_register ?? '')
          setNamaJenis(doc.document_types?.name ?? '')
          setSkConfig(cfg)
          setKolomDetail(detail ? Object.keys(detail) : null)
          setValues(nilaiAwal)
          setStatus(normalisasiStatus(doc.registration_status || 'lengkap'))
          setAwal({ values: nilaiAwal, status: normalisasiStatus(doc.registration_status || 'lengkap') })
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

      // 1. Kolom milik tabel induk `documents` (nomor_register, nomor, tanggal) + status
      const payloadHeader: Record<string, string | number | null> = {}
      for (const f of skConfig?.fields ?? []) {
        if (f.table === 'header') payloadHeader[f.name] = keNilai(f)
      }

      const { error } = await supabase
        .from('documents')
        .update({
          ...payloadHeader,
          registration_status: status,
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
      if (awal && awal.status !== status) {
        perubahan.push(`Status: ${label(awal.status)} → ${label(status)}`)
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

  const statusAktif = normalisasiStatus(status)
  const statusInfo = STATUS_OPTIONS.find((o) => o.value === statusAktif)
  const fieldHeader = skConfig?.fields.filter((f) => f.table === 'header') ?? []
  const fieldDetail = skConfig?.fields.filter((f) => f.table === 'detail') ?? []

  return (
    <form onSubmit={handleUpdate} className="min-h-screen bg-slate-50 px-4 py-6 sm:px-6 md:py-10">
      <div className="mx-auto max-w-4xl space-y-5">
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

        {/* Kartu utama */}
        <article className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          {/* Judul dokumen */}
          <header className="flex flex-col gap-5 bg-gradient-to-br from-brand-800 via-brand-700 to-slate-500 px-6 py-7 text-white sm:flex-row sm:items-center sm:justify-between md:px-8">
            <div className="min-w-0">
              <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-brand-200">
                <Pencil className="h-4 w-4" /> Form Verifikasi &amp; Edit Surat
              </p>
              <h1 className="mt-2 text-2xl font-bold tracking-tight md:text-3xl">
                {namaJenis || 'Surat Pelayanan Desa'}
              </h1>
            </div>

            <div className="shrink-0 rounded-xl border border-white/15 bg-white/10 px-5 py-3 sm:text-right">
              <p className="text-[11px] font-medium uppercase tracking-wider text-brand-200">
                No. Registrasi
              </p>
              <p className="mt-0.5 font-mono text-lg font-bold">{noRegistrasi || '-'}</p>
            </div>
          </header>

          {/* Bagian 1: status verifikasi */}
          <section className="space-y-5 px-6 py-7 md:px-8">
            <SectionHeading
              icon={ShieldCheck}
              title="Status Verifikasi Dokumen"
              description="Pilih status yang sesuai dengan kondisi berkas saat ini."
            />

            <div
              role="radiogroup"
              aria-label="Status verifikasi dokumen"
              className="grid grid-cols-1 gap-3 sm:grid-cols-3"
            >
              {STATUS_OPTIONS.map((opt) => {
                const selected = statusAktif === opt.value
                const Icon = opt.icon
                return (
                  <button
                    key={opt.value}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() => setStatus(opt.value)}
                    className={`relative flex min-h-[88px] flex-col items-start gap-2.5 rounded-xl border p-4 text-left transition-all focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-500/25 ${
                      selected
                        ? opt.active
                        : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    <span
                      className={`flex h-8 w-8 items-center justify-center rounded-lg transition-colors ${
                        selected ? opt.iconActive : 'bg-slate-100 text-slate-500'
                      }`}
                    >
                      <Icon className="h-4 w-4" />
                    </span>
                    <span>
                      <span
                        className={`block text-sm font-semibold ${
                          selected ? 'text-slate-900' : 'text-slate-700'
                        }`}
                      >
                        {opt.label}
                      </span>
                      <span className="mt-0.5 block text-xs leading-snug text-slate-500">
                        {opt.desc}
                      </span>
                    </span>
                    {selected && (
                      <span className="absolute right-3 top-3 flex h-5 w-5 items-center justify-center rounded-full bg-slate-900 text-white">
                        <Check className="h-3 w-3" strokeWidth={3} />
                      </span>
                    )}
                  </button>
                )
              })}
            </div>
          </section>

          {/* Bagian 2: data registrasi (tabel induk) */}
          {fieldHeader.length > 0 && (
            <section className="space-y-5 border-t border-slate-100 px-6 py-7 md:px-8">
              <SectionHeading
                icon={FileText}
                title="Data Registrasi"
                description="Nomor registrasi, nomor surat resmi, dan tanggal."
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
          <section className="space-y-5 border-t border-slate-100 bg-slate-50/50 px-6 py-7 md:px-8">
            <SectionHeading
              icon={ListFilter}
              title="Rincian Isian Formulir"
              description="Seluruh isian surat ini. Periksa dan perbaiki bagian yang keliru."
            />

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
        <div className="sticky bottom-4 z-10 flex flex-col-reverse gap-3 rounded-2xl border border-slate-200 bg-white/95 p-3 shadow-lg backdrop-blur sm:flex-row sm:items-center sm:justify-end">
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