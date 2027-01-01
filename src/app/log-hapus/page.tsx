'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { createClient } from '@/utils/supabase/client'
import { PageHeader } from '@/components/modul-a/PageHeader'
import { useFeedback } from '@/components/ui/Feedback'
import { pulihkanData } from './actions'
import {
  AlertTriangle,
  Eye,
  FileText,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldAlert,
  Trash2,
  User,
  Users,
  X,
} from 'lucide-react'

type LogHapus = {
  id: string
  jenis_data: string
  data_id: string | null
  judul: string
  rincian: Record<string, unknown> | null
  data_lengkap: Record<string, unknown> | null
  alasan: string
  dihapus_oleh: string | null
  dihapus_oleh_nama: string | null
  dihapus_oleh_email: string | null
  dipulihkan_pada: string | null
  dipulihkan_oleh_nama: string | null
  created_at: string
}

const JENIS: Record<string, { label: string; kelas: string; Icon: typeof FileText }> = {
  surat: {
    label: 'Data Surat',
    kelas: 'bg-blue-50 text-blue-700 border-blue-200',
    Icon: FileText,
  },
  penduduk: {
    label: 'Data Penduduk',
    kelas: 'bg-violet-50 text-violet-700 border-violet-200',
    Icon: Users,
  },
  berkas: {
    label: 'Berkas Digital',
    kelas: 'bg-amber-50 text-amber-700 border-amber-200',
    Icon: Trash2,
  },
  backup: {
    label: 'Berkas Backup',
    kelas: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    Icon: ShieldAlert,
  },
}

const LABEL_RINCIAN: Record<string, string> = {
  jenis_surat: 'Jenis Surat',
  nomor_surat: 'Nomor Surat',
  nama_pemohon: 'Nama Pemohon',
  nik_pemohon: 'NIK Pemohon',
  tanggal_registrasi: 'Tanggal Registrasi',
  status_registrasi: 'Status Registrasi',
  jumlah_berkas_dihapus: 'Jumlah Berkas Dihapus',
  nama: 'Nama',
  nik: 'NIK',
  no_kk: 'No. KK',
  tempat_lahir: 'Tempat Lahir',
  tanggal_lahir: 'Tanggal Lahir',
  jenis_kelamin: 'Jenis Kelamin',
  alamat: 'Alamat',
  rt: 'RT',
  rw: 'RW',
  nama_berkas: 'Nama Berkas',
  berkas_utama: 'Berkas Utama',
  tahun: 'Tahun',
  total_ukuran: 'Total Ukuran',
  jumlah_surat_terdampak: 'Jumlah Surat Terdampak',
}

function formatWaktu(iso: string): string {
  const d = new Date(iso)
  if (isNaN(d.getTime())) return '-'
  return d.toLocaleString('id-ID', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

function formatNilai(v: unknown): string {
  if (v === null || v === undefined) return '-'
  if (typeof v === 'boolean') return v ? 'Ya' : 'Tidak'
  const teks = String(v).trim()
  return teks === '' ? '-' : teks
}

function labelRincian(kunci: string): string {
  return (
    LABEL_RINCIAN[kunci] ??
    kunci.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())
  )
}

function punyaSalinan(log: LogHapus): boolean {
  return Boolean(log.data_lengkap && Object.keys(log.data_lengkap).length > 0)
}

function bisaDipulihkan(log: LogHapus): boolean {
  if (log.dipulihkan_pada) return false
  if (!punyaSalinan(log)) return false
  return log.jenis_data === 'penduduk' || log.jenis_data === 'surat'
}

function peringatanPulih(log: LogHapus): string | null {
  if (log.dipulihkan_pada) return null
  if (log.jenis_data === 'berkas') {
    return 'Berkas fisik sudah dihapus dari penyimpanan, jadi tidak bisa dipulihkan.'
  }
  if (log.jenis_data === 'backup') {
    return 'Berkas fisik sudah dihapus dari penyimpanan, jadi tidak bisa dipulihkan.'
  }
  if (!punyaSalinan(log)) {
    return 'Catatan lama ini belum menyimpan salinan lengkap data. Jalankan ulang supabase/schema.sql agar penghapusan berikutnya bisa dipulihkan.'
  }
  return null
}

export default function LogHapusPage() {
  const { toast, confirm } = useFeedback()
  const [daftar, setDaftar] = useState<LogHapus[]>([])
  const [memuat, setMemuat] = useState(true)
  const [galat, setGalat] = useState<string | null>(null)
  const [cari, setCari] = useState('')
  const [jenis, setJenis] = useState('')
  const [dipilih, setDipilih] = useState<LogHapus | null>(null)
  const [memulihkan, setMemulihkan] = useState(false)

  const muat = useCallback(async () => {
    setMemuat(true)
    setGalat(null)
    try {
      const supabase = createClient()
      const { data, error } = await supabase
        .from('log_hapus')
        .select('*')
        .is('dipulihkan_pada', null)
        .order('created_at', { ascending: false })
        .limit(500)

      if (error) {
        if (error.code === '42P01' || error.code === 'PGRST205') {
          setGalat(
            'Tabel log_hapus belum ada di database. Jalankan ulang supabase/schema.sql di Supabase SQL Editor.'
          )
          return
        }
        throw error
      }
      setDaftar((data ?? []) as LogHapus[])
    } catch (err) {
      console.error('Gagal memuat log hapus:', err)
      setGalat(
        err instanceof Error ? err.message : 'Gagal memuat log hapus. Periksa koneksi lalu coba lagi.'
      )
    } finally {
      setMemuat(false)
    }
  }, [])

  useEffect(() => {
    const t = setTimeout(() => muat(), 0)
    return () => clearTimeout(t)
  }, [muat])

  useEffect(() => {
    if (!dipilih) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !memulihkan) setDipilih(null)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [dipilih, memulihkan])

  const hasil = useMemo(() => {
    const kata = cari.trim().toLowerCase()
    return daftar.filter((log) => {
      if (jenis && log.jenis_data !== jenis) return false
      if (!kata) return true
      const teksRincian = log.rincian ? JSON.stringify(log.rincian) : ''
      return [
        log.judul,
        log.alasan,
        log.dihapus_oleh_nama,
        log.dihapus_oleh_email,
        log.jenis_data,
        teksRincian,
      ]
        .filter(Boolean)
        .some((nilai) => String(nilai).toLowerCase().includes(kata))
    })
  }, [daftar, cari, jenis])

  const mintaPulih = (log: LogHapus) => {
    confirm({
      title: 'Pulihkan data ini?',
      message: `Data "${log.judul}" akan dikembalikan ke daftar aktif.`,
      confirmLabel: 'Pulihkan',
      cancelLabel: 'Batal',
      tone: 'primary',
      onConfirm: async () => {
        setMemulihkan(true)
        try {
          const jawaban = await pulihkanData(log.id)
          if (jawaban.ok) {
            toast('success', 'Data berhasil dipulihkan', jawaban.pesan)
            setDipilih(null)
            await muat()
          } else {
            toast('error', 'Gagal memulihkan data', jawaban.pesan)
          }
        } catch (err) {
          toast(
            'error',
            'Gagal memulihkan data',
            err instanceof Error ? err.message : 'Terjadi kesalahan. Coba lagi.'
          )
        } finally {
          setMemulihkan(false)
        }
      },
    })
  }

  return (
    <div className="min-h-screen space-y-6 bg-slate-50 p-4 sm:p-8">
      <PageHeader
        icon={ShieldAlert}
        title="Log Hapus Data"
        description="Riwayat permanen semua data yang dihapus: siapa yang menghapus, apa yang dihapus, alasan, dan waktunya."
        action={
          <button
            type="button"
            onClick={muat}
            disabled={memuat}
            className="inline-flex items-center gap-2 rounded-lg bg-white px-4 py-2.5 text-xs font-semibold text-brand-800 shadow-sm transition-all hover:bg-brand-50 disabled:opacity-60"
          >
            <RefreshCw className={`h-4 w-4 ${memuat ? 'animate-spin' : ''}`} />
            Muat ulang
          </button>
        }
      />

      <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs leading-relaxed text-amber-800">
        <strong>Catatan keamanan:</strong> setiap penghapusan wajib memakai alasan. Nama dan
        email akun yang menghapus diambil dari sesi login, lalu disimpan permanen. Klik satu
        baris untuk melihat rinciannya. Data penduduk dan data surat bisa dipulihkan kembali;
        catatan yang sudah dipulihkan otomatis dihapus dari daftar agar log tidak menumpuk.
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-col gap-3 border-b border-slate-100 bg-slate-50/50 p-4 sm:flex-row sm:items-center">
          <div className="relative w-full sm:max-w-sm">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={cari}
              onChange={(e) => setCari(e.target.value)}
              placeholder="Cari nama akun, judul, alasan, atau NIK..."
              className="w-full rounded-lg border border-slate-200 bg-white py-2 pl-9 pr-4 text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>
          <select
            value={jenis}
            onChange={(e) => setJenis(e.target.value)}
            className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-600"
          >
            <option value="">Semua jenis data</option>
            <option value="surat">Data Surat</option>
            <option value="penduduk">Data Penduduk</option>
            <option value="berkas">Berkas Digital</option>
            <option value="backup">Berkas Backup</option>
          </select>
          <span className="text-xs font-medium text-slate-500 sm:ml-auto">
            Total: <strong className="text-slate-900">{hasil.length}</strong> catatan
          </span>
        </div>

        {memuat ? (
          <div className="flex items-center justify-center gap-2 p-10 text-sm text-slate-500">
            <RefreshCw className="h-4 w-4 animate-spin" /> Memuat log hapus...
          </div>
        ) : galat ? (
          <div className="flex items-start gap-2 p-6 text-sm text-red-700">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{galat}</span>
          </div>
        ) : hasil.length === 0 ? (
          <div className="p-10 text-center">
            <ShieldAlert className="mx-auto h-9 w-9 text-slate-300" />
            <p className="mt-2 text-sm font-semibold text-slate-700">
              {daftar.length === 0 ? 'Belum ada data yang dihapus' : 'Tidak ada catatan yang cocok'}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {daftar.length === 0
                ? 'Setiap penghapusan surat, penduduk, atau berkas akan muncul di sini.'
                : 'Ubah kata pencarian atau filter jenis data.'}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[860px] text-left text-xs">
              <thead className="bg-slate-50 text-[10px] uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-4 py-3 font-semibold">Waktu</th>
                  <th className="px-4 py-3 font-semibold">Jenis</th>
                  <th className="px-4 py-3 font-semibold">Data</th>
                  <th className="px-4 py-3 font-semibold">Dihapus oleh</th>
                  <th className="px-4 py-3 font-semibold">Alasan</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 text-right font-semibold">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {hasil.map((log) => {
                  const info = JENIS[log.jenis_data] ?? {
                    label: log.jenis_data,
                    kelas: 'bg-slate-50 text-slate-700 border-slate-200',
                    Icon: Trash2,
                  }
                  const Icon = info.Icon
                  return (
                    <tr
                      key={log.id}
                      onClick={() => setDipilih(log)}
                      className="cursor-pointer transition-colors hover:bg-slate-50"
                    >
                      <td className="whitespace-nowrap px-4 py-3 text-slate-500">
                        {formatWaktu(log.created_at)}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ${info.kelas}`}
                        >
                          <Icon className="h-3 w-3" />
                          {info.label}
                        </span>
                      </td>
                      <td className="max-w-[240px] px-4 py-3">
                        <p className="truncate font-semibold text-slate-900" title={log.judul}>
                          {log.judul}
                        </p>
                      </td>
                      <td className="max-w-[180px] px-4 py-3">
                        <p className="truncate text-slate-700">
                          {log.dihapus_oleh_nama || log.dihapus_oleh_email || 'Akun tidak diketahui'}
                        </p>
                        {log.dihapus_oleh_nama && log.dihapus_oleh_email && (
                          <p className="truncate text-[11px] text-slate-400">
                            {log.dihapus_oleh_email}
                          </p>
                        )}
                      </td>
                      <td className="max-w-[200px] px-4 py-3">
                        <p className="truncate text-slate-600" title={log.alasan}>
                          {log.alasan}
                        </p>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3">
                        {log.dipulihkan_pada ? (
                          <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                            Dipulihkan
                          </span>
                        ) : bisaDipulihkan(log) ? (
                          <span className="rounded-full border border-slate-200 bg-slate-50 px-2 py-0.5 text-[10px] font-bold text-slate-600">
                            Bisa dipulihkan
                          </span>
                        ) : (
                          <span className="text-[11px] text-slate-400">-</span>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation()
                            setDipilih(log)
                          }}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          Lihat
                        </button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {dipilih && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          onClick={() => {
            if (!memulihkan) setDipilih(null)
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            onClick={(e) => e.stopPropagation()}
            className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white shadow-2xl"
          >
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 p-4 sm:p-5">
              <div className="min-w-0">
                <p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">
                  Rincian catatan hapus
                </p>
                <h2 className="mt-1 break-words text-base font-bold text-slate-900">
                  {dipilih.judul}
                </h2>
                <p className="mt-1 text-[11px] text-slate-500">
                  {formatWaktu(dipilih.created_at)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDipilih(null)}
                disabled={memulihkan}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 disabled:opacity-50"
                aria-label="Tutup"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-4 p-4 sm:p-5">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="flex items-start gap-2.5 rounded-xl border border-slate-200 bg-slate-50/60 p-3">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-600">
                    <User className="h-4 w-4" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                      Dihapus oleh
                    </p>
                    <p className="mt-0.5 break-words text-sm font-semibold text-slate-900">
                      {dipilih.dihapus_oleh_nama || dipilih.dihapus_oleh_email || 'Akun tidak diketahui'}
                    </p>
                    {dipilih.dihapus_oleh_nama && dipilih.dihapus_oleh_email && (
                      <p className="break-words text-[11px] text-slate-500">
                        {dipilih.dihapus_oleh_email}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50/60 p-3">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-red-100 text-red-600">
                    <AlertTriangle className="h-4 w-4" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-[10px] font-semibold uppercase tracking-wide text-red-600">
                      Alasan penghapusan
                    </p>
                    <p className="mt-0.5 whitespace-pre-line break-words text-sm leading-relaxed text-slate-800">
                      {dipilih.alasan}
                    </p>
                  </div>
                </div>
              </div>

              {dipilih.dipulihkan_pada && (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-xs text-emerald-800">
                  Sudah dipulihkan pada {formatWaktu(dipilih.dipulihkan_pada)}
                  {dipilih.dipulihkan_oleh_nama ? ` oleh ${dipilih.dipulihkan_oleh_nama}` : ''}.
                </div>
              )}

              {(() => {
                const rincian = dipilih.rincian
                  ? Object.entries(dipilih.rincian).filter(
                      ([, v]) => v !== null && v !== undefined && String(v).trim() !== ''
                    )
                  : []
                if (rincian.length === 0) return null
                return (
                  <div className="rounded-xl border border-slate-200 bg-white p-3">
                    <p className="mb-2 text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                      Rincian data yang dihapus
                    </p>
                    <div className="grid grid-cols-1 gap-x-4 gap-y-2 sm:grid-cols-2 lg:grid-cols-3">
                      {rincian.map(([kunci, nilai]) => (
                        <div key={kunci} className="min-w-0">
                          <dt className="text-[10px] text-slate-400">{labelRincian(kunci)}</dt>
                          <dd className="break-words text-xs font-medium text-slate-700">
                            {formatNilai(nilai)}
                          </dd>
                        </div>
                      ))}
                    </div>
                  </div>
                )
              })()}

              {peringatanPulih(dipilih) && (
                <div className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2.5 text-xs text-amber-800">
                  {peringatanPulih(dipilih)}
                </div>
              )}
            </div>

            <div className="flex flex-col-reverse gap-2 border-t border-slate-100 bg-slate-50 p-4 sm:flex-row sm:justify-end sm:p-5">
              <button
                type="button"
                onClick={() => setDipilih(null)}
                disabled={memulihkan}
                className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
              >
                Tutup
              </button>
              {bisaDipulihkan(dipilih) && (
                <button
                  type="button"
                  onClick={() => mintaPulih(dipilih)}
                  disabled={memulihkan}
                  className="inline-flex items-center justify-center gap-2 rounded-lg bg-brand-600 px-4 py-2 text-xs font-semibold text-white hover:bg-brand-700 disabled:opacity-60"
                >
                  <RotateCcw className={`h-3.5 w-3.5 ${memulihkan ? 'animate-spin' : ''}`} />
                  {memulihkan ? 'Memulihkan...' : 'Pulihkan Data'}
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
