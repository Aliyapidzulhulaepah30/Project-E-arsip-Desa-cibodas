'use client'

import { useState, useEffect } from 'react'
import { useParams, useRouter } from 'next/navigation'
import Link from 'next/link'
import { createClient } from '@/utils/supabase/client'
import { getSkType, type FieldConfig } from '@/lib/sk-types'
import { useFeedback } from '@/components/ui/Feedback'
import {
  ArrowLeft,
  RefreshCw,
  Eye,
  FileText,
  CheckCircle2,
  Clock,
  User,
  Calendar,
  Hash,
  FileCheck2,
  ListFilter,
  Pencil,
  Printer,
  FileX,
  StickyNote,
  Trash2,
  History,
  Lock,
  type LucideIcon,
} from 'lucide-react'

interface LogRiwayat {
  id: string
  action: string
  description: string | null
  created_at: string
}

const AKSI_LABEL: Record<string, string> = { tambah: 'Dibuat', ubah: 'Diubah' }

function formatWaktu(iso: string): string {
  return new Date(iso).toLocaleString('id-ID', {
    day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit',
  })
}

type DetailRecord = Record<string, string | number | boolean | null | undefined>

interface DokumenInduk {
  id: string
  nomor_register: string | null
  nomor: string | null
  tanggal: string | null
  registration_status: string
  document_types: { name: string; code: string } | null
}

interface RegistrasiDetail {
  id_registrasi: string
  no_surat: string | null
  nama_pemohon: string | null
  nik_pemohon: string | null
  keterangan: string | null
  tanggal: string
  status: string
  jenis_surat?: {
    nama_jenis: string
    kode_jenis: string
  }
}

// Kolom teknis yang tidak perlu ditampilkan ke pengguna
const KOLOM_DISEMBUNYIKAN = ['id', 'document_id', 'created_at', 'updated_at', 'created_by']

function formatTanggal(nilai: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(nilai)
  if (!m) return nilai
  return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])).toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })
}

// "tempat_lahir" -> "Tempat Lahir" (dipakai bila label tidak ada di konfigurasi)
function rapikanLabel(key: string): string {
  return key
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase())
}

function formatNilai(val: DetailRecord[string], field?: FieldConfig): string | null {
  if (val === null || val === undefined) return null
  if (typeof val === 'boolean') return val ? 'Ya' : 'Tidak'
  const teks = String(val).trim()
  if (teks === '') return null
  const opsi = field?.options?.find((o) => o.value === teks)
  if (opsi) return opsi.label
  if (field?.type === 'time') return teks.slice(0, 5)
  return formatTanggal(teks)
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

// Kartu isian seragam: ukuran dan gaya sama untuk semua bagian
function InfoTile({
  icon: Icon,
  label,
  value,
  mono = false,
  muted = false,
  iconTone = 'brand',
}: {
  icon?: LucideIcon
  label: string
  value: string
  mono?: boolean
  muted?: boolean
  iconTone?: 'brand' | 'slate'
}) {
  return (
    <div className="flex min-h-[84px] items-start gap-3.5 rounded-xl border border-slate-200 bg-slate-50/60 p-4 transition-colors hover:border-brand-200 hover:bg-white">
      {Icon && (
        <span
          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${
            iconTone === 'brand' ? 'bg-brand-50 text-brand-700' : 'bg-slate-100 text-slate-500'
          }`}
        >
          <Icon className="h-[18px] w-[18px]" />
        </span>
      )}
      <div className="min-w-0 flex-1">
        <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</p>
        <p
          className={`mt-1.5 break-words text-[15px] font-semibold leading-snug ${
            muted ? 'italic font-medium text-slate-400' : 'text-slate-900'
          } ${mono ? 'font-mono tracking-tight' : ''}`}
        >
          {value}
        </p>
      </div>
    </div>
  )
}

export default function DetailDokumenPage() {
  const params = useParams()
  const idRegistrasi = params.id
  const router = useRouter()
  const { toast, confirm } = useFeedback()
  const [riwayat, setRiwayat] = useState<LogRiwayat[]>([])
  const [data, setData] = useState<RegistrasiDetail | null>(null)
  const [detailSpecific, setDetailSpecific] = useState<{
    tableName: string
    data: DetailRecord
    fields: FieldConfig[]
  } | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let isMounted = true

    const loadFullDetail = async () => {
      try {
        const supabase = createClient()

        // 1. Ambil data induk dokumen + jenis suratnya
        const { data: docData, error: mainErr } = await supabase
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
          .eq('id', idRegistrasi)
          .single()

        if (mainErr || !docData) {
          console.error('Data registrasi tidak ditemukan:', mainErr)
          return
        }

        const doc = docData as unknown as DokumenInduk
        const config = getSkType(doc.document_types?.code ?? '')

        // 2. Ambil baris tabel detail yang benar (ditentukan oleh kode jenis surat).
        //    Nama/NIK/catatan pemohon memang tinggal di tabel detail, bukan di `documents`.
        let detail: DetailRecord | null = null
        if (config) {
          const { data: detailData } = await supabase
            .from(config.detailTable)
            .select('*')
            .eq('document_id', doc.id)
            .maybeSingle()
          if (detailData) detail = detailData as DetailRecord
        }

        const teksDetail = (kolom?: string) => {
          if (!kolom || !detail) return null
          const nilai = detail[kolom]
          return nilai === undefined || nilai === null || String(nilai).trim() === ''
            ? null
            : String(nilai)
        }

        const { data: logData } = await supabase
          .from('document_logs')
          .select('id, action, description, created_at')
          .eq('document_id', doc.id)
          .order('created_at', { ascending: false })

        if (isMounted) {
          setRiwayat((logData ?? []) as LogRiwayat[])
          setData({
            id_registrasi: doc.id,
            no_surat: doc.nomor ?? doc.nomor_register ?? null,
            nama_pemohon: teksDetail(config?.namaColumn),
            nik_pemohon: teksDetail(config?.nikColumn),
            keterangan: teksDetail('keterangan') ?? teksDetail('keperluan'),
            tanggal: doc.tanggal ?? '',
            status: doc.registration_status,
            jenis_surat: doc.document_types
              ? {
                  nama_jenis: doc.document_types.name,
                  kode_jenis: doc.document_types.code,
                }
              : undefined,
          })

          if (detail && config) {
            setDetailSpecific({
              tableName: config.detailTable,
              data: detail,
              fields: config.fields,
            })
          }
        }
      } catch (err) {
        console.error('Error fetching detail:', err)
      } finally {
        if (isMounted) setLoading(false)
      }
    }

    if (idRegistrasi) {
      loadFullDetail()
    }

    return () => {
      isMounted = false
    }
  }, [idRegistrasi])

  const hapusSurat = () => {
    if (!data) return
    confirm({
      title: 'Hapus surat ini?',
      tone: 'danger',
      confirmLabel: 'Ya, hapus permanen',
      message: (
        <>
          Surat <strong className="text-slate-700">{data.jenis_surat?.nama_jenis}</strong>
          {data.no_surat && <> No. <span className="font-mono">{data.no_surat}</span></>}
          {data.nama_pemohon && <> atas nama <strong className="text-slate-700">{data.nama_pemohon}</strong></>} beserta
          seluruh rincian dan riwayatnya akan dihapus permanen dan tidak bisa dikembalikan.
        </>
      ),
      onConfirm: async () => {
        const supabase = createClient()
        const { data: terhapus, error } = await supabase
          .from('documents')
          .delete()
          .eq('id', data.id_registrasi)
          .select('id')
        if (error) {
          toast('error', 'Gagal menghapus surat', error.message)
          return
        }
        if (!terhapus || terhapus.length === 0) {
          toast('error', 'Surat tidak dapat dihapus', 'Surat yang sudah terverifikasi dikunci dan tidak bisa dihapus.')
          return
        }
        toast('success', 'Surat dihapus', 'Data surat berhasil dihapus permanen.')
        router.push('/modul-a/registrasi/data')
        router.refresh()
      },
    })
  }

  if (loading) {
    return (
      <div className="flex min-h-[60vh] flex-col items-center justify-center gap-3 bg-slate-50 text-sm text-slate-500">
        <RefreshCw className="h-6 w-6 animate-spin text-brand-600" />
        <span>Memuat arsip dokumen lengkap...</span>
      </div>
    )
  }

  if (!data) {
    return (
      <div className="mx-auto flex min-h-[60vh] max-w-md flex-col items-center justify-center gap-4 bg-slate-50 px-4 text-center">
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-red-50 text-red-600">
          <FileX className="h-6 w-6" />
        </div>
        <div>
          <h1 className="text-lg font-bold text-slate-900">Data surat tidak ditemukan</h1>
          <p className="mt-1 text-sm text-slate-500">
            Surat yang Anda cari tidak ada atau Anda tidak memiliki akses.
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

  // Format Status
  const getStatusBadge = (statusStr: string) => {
    const s = statusStr ? statusStr.toLowerCase() : ''
    if (s === 'terverifikasi') {
      return (
        <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold tracking-wide text-emerald-700">
          <CheckCircle2 className="h-3.5 w-3.5" /> TERVERIFIKASI
        </span>
      )
    }
    if (s === 'belum_lengkap') {
      return (
        <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-xs font-semibold tracking-wide text-amber-700">
          <Clock className="h-3.5 w-3.5" /> BELUM LENGKAP
        </span>
      )
    }
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-blue-200 bg-blue-50 px-3 py-1 text-xs font-semibold tracking-wide text-blue-700">
        <FileCheck2 className="h-3.5 w-3.5" /> LENGKAP
      </span>
    )
  }

  // Daftar rincian isian (label dari konfigurasi jenis surat bila ada)
  const rincian = detailSpecific
    ? Object.entries(detailSpecific.data)
        .filter(([key]) => !KOLOM_DISEMBUNYIKAN.includes(key))
        .map(([key, val]) => {
          const field = detailSpecific.fields.find((f) => f.name === key)
          return {
            key,
            label: field?.label ?? rapikanLabel(key),
            value: formatNilai(val, field),
          }
        })
    : []

  return (
    <div className="min-h-screen bg-slate-50 px-4 py-6 sm:px-6 md:py-8">
      <div className="mx-auto max-w-5xl space-y-5">
        {/* Bilah aksi */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            href="/modul-a/registrasi/data"
            className="inline-flex h-10 items-center gap-2 rounded-xl bg-brand-700 px-4 text-sm font-medium text-white shadow-sm transition-colors hover:bg-brand-800 active:bg-brand-900 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-500/30"
          >
            <ArrowLeft className="h-4 w-4" /> Kembali ke Data Surat
          </Link>

          <div className="flex flex-wrap items-center gap-2.5">
            {getStatusBadge(data.status)}
            <Link
              href={`/modul-a/registrasi/data/${data.id_registrasi}/cetak`}
              className="inline-flex h-10 items-center gap-2 rounded-xl border border-blue-200 bg-blue-50 px-4 text-sm font-medium text-blue-700 shadow-sm transition-colors hover:bg-blue-100 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-500/20"
            >
              <Printer className="h-4 w-4" /> Cetak Surat
            </Link>
            <Link
              href={`/modul-a/registrasi/data/${data.id_registrasi}/edit`}
              className="inline-flex h-10 items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 text-sm font-medium text-slate-700 shadow-sm transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-500/20"
            >
              <Pencil className="h-4 w-4" /> Edit
            </Link>
            {data.status === 'terverifikasi' ? (
              <span
                title="Surat terverifikasi dikunci dan tidak bisa dihapus"
                className="inline-flex h-10 items-center gap-2 rounded-xl border border-slate-200 bg-slate-100 px-4 text-sm font-medium text-slate-400"
              >
                <Lock className="h-4 w-4" /> Terkunci
              </span>
            ) : (
              <button
                onClick={hapusSurat}
                className="inline-flex h-10 items-center gap-2 rounded-xl border border-red-200 bg-white px-4 text-sm font-medium text-red-600 shadow-sm transition-colors hover:bg-red-50 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-red-500/20"
              >
                <Trash2 className="h-4 w-4" /> Hapus
              </button>
            )}
          </div>
        </div>

        {/* Judul dokumen */}
        <header className="flex flex-col gap-4 rounded-2xl border border-brand-900/20 bg-gradient-to-br from-brand-800 via-brand-700 to-slate-500 px-6 py-5 text-white shadow-md shadow-brand-900/10 sm:flex-row sm:items-center sm:justify-between md:px-7">
          <div className="flex min-w-0 items-center gap-4">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-white/10 ring-1 ring-white/15">
              <Eye className="h-6 w-6" />
            </span>
            <div className="min-w-0">
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-brand-200">
                Detail Arsip Surat Pelayanan
              </p>
              <h1 className="mt-1 truncate text-xl font-bold tracking-tight md:text-2xl">
                {data.jenis_surat?.nama_jenis || 'Surat Pelayanan Desa'}
              </h1>
            </div>
          </div>

          <div className="shrink-0 rounded-xl border border-white/15 bg-white/10 px-5 py-3 sm:text-right">
            <p className="text-[11px] font-medium uppercase tracking-wider text-brand-200">
              No. Surat
            </p>
            <p className="mt-0.5 font-mono text-base font-bold md:text-lg">
              {data.no_surat || '-'}
            </p>
          </div>
        </header>

        {/* Kartu isi */}
        <article className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-card">
          {/* Bagian 1: ringkasan */}
          <section className="space-y-5 px-5 py-6 sm:px-6 md:px-7">
            <SectionHeading
              icon={FileText}
              title="Informasi Utama Permohonan"
              description="Ringkasan data pemohon dan nomor surat."
            />

            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <InfoTile icon={User} label="Nama Pemohon" value={data.nama_pemohon || '-'} />
              <InfoTile icon={Hash} label="NIK Pemohon" value={data.nik_pemohon || '-'} mono />
              <InfoTile
                icon={FileText}
                label="Nomor Surat Resmi Desa"
                value={data.no_surat || 'Belum diberi nomor surat'}
                mono={!!data.no_surat}
                muted={!data.no_surat}
              />
              <InfoTile
                icon={Calendar}
                label="Tanggal Registrasi"
                value={data.tanggal ? formatTanggal(data.tanggal) : '-'}
              />
            </div>

            <div className="flex items-start gap-3.5 rounded-xl border border-slate-200 bg-slate-50/60 p-4">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-700">
                <StickyNote className="h-[18px] w-[18px]" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Catatan / Keperluan Pelayanan
                </p>
                <p
                  className={`mt-1.5 whitespace-pre-line text-[15px] leading-relaxed ${
                    data.keterangan ? 'text-slate-800' : 'italic text-slate-400'
                  }`}
                >
                  {data.keterangan || 'Tidak ada catatan tambahan.'}
                </p>
              </div>
            </div>
          </section>

          {/* Bagian 2: seluruh isian formulir */}
          <section className="space-y-5 border-t border-slate-100 px-5 py-6 sm:px-6 md:px-7">
            <SectionHeading
              icon={ListFilter}
              title="Rincian Isian Formulir"
              description="Seluruh data yang diisi saat registrasi surat."
            />

            {rincian.length > 0 ? (
              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                {rincian.map((item) => (
                  <InfoTile
                    key={item.key}
                    label={item.label}
                    value={item.value ?? '-'}
                    muted={!item.value}
                  />
                ))}
              </div>
            ) : (
              <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-6 text-center text-sm text-slate-500">
                Tidak ada rincian data khusus tambahan untuk jenis surat ini.
              </div>
            )}
          </section>

          {/* Bagian 3: riwayat perubahan */}
          <section className="space-y-5 border-t border-slate-100 px-5 py-6 sm:px-6 md:px-7">
            <SectionHeading
              icon={History}
              title="Riwayat Perubahan"
              description="Catatan siapa mengubah apa dan kapan."
            />
            {riwayat.length > 0 ? (
              <ol className="relative ml-4 space-y-5 border-l-2 border-brand-100 pl-6">
                {riwayat.map((l) => (
                  <li key={l.id} className="relative">
                    <span className="absolute -left-[33px] top-1 flex h-4 w-4 items-center justify-center rounded-full border-2 border-brand-600 bg-white" />
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-full bg-brand-50 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wide text-brand-700">
                        {AKSI_LABEL[l.action] ?? l.action}
                      </span>
                      <time className="text-xs text-slate-400">{formatWaktu(l.created_at)}</time>
                    </div>
                    <p className="mt-1.5 break-words text-sm leading-relaxed text-slate-700">
                      {l.description || '-'}
                    </p>
                  </li>
                ))}
              </ol>
            ) : (
              <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-6 text-center text-sm text-slate-500">
                Belum ada riwayat perubahan untuk surat ini.
              </div>
            )}
          </section>
        </article>
      </div>
    </div>
  )
}
