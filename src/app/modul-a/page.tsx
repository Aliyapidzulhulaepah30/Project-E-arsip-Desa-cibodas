'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import { createClient } from '@/utils/supabase/client'
import { PageHeader } from '@/components/modul-a/PageHeader'
import { registrationStatusLabel, detailEmbedSelect, ambilPemohon } from '@/lib/sk-types'
import { ambilNomorUrut } from '@/lib/nomor-urut'
import { 
  FileText, 
  Clock, 
  CheckCircle2, 
  FileCheck, 
  PlusCircle,
  Eye,
  Edit,
  ArrowRight,
  RefreshCw,
  LayoutDashboard
} from 'lucide-react'

interface DokumenRingkas {
  id: string
  nomor_register: string | null
  nomor: string | null
  nama_pemohon: string | null
  nik_pemohon: string | null
  tanggal: string | null
  registration_status: string
  nomor_urut?: number
  document_types?: {
    name: string
  } | null
}

// Warna badge per status (kelas ditulis utuh supaya terdeteksi Tailwind)
const STATUS_BADGE: Record<string, string> = {
  belum_lengkap: 'bg-amber-50 text-amber-700 border-amber-200',
  lengkap: 'bg-blue-50 text-blue-700 border-blue-200',
  menunggu_pengarsipan: 'bg-blue-50 text-blue-700 border-blue-200',
  terverifikasi: 'bg-emerald-50 text-emerald-700 border-emerald-200',
}
const STATUS_BADGE_DEFAULT = 'bg-slate-50 text-slate-600 border-slate-200'

export default function DashboardModulA() {
  const [stats, setStats] = useState({
    total: 0,
    belumLengkap: 0,
    lengkap: 0,
    terverifikasi: 0
  })
  const [recentData, setRecentData] = useState<DokumenRingkas[]>([])
  const [loading, setLoading] = useState(true)

  const loadDashboardData = async () => {
    try {
      const supabase = createClient()

      // 1. Ambil hitungan statistik
      const { count: totalCount } = await supabase
        .from('documents')
        .select('*', { count: 'exact', head: true })

      const { count: belumLengkapCount } = await supabase
        .from('documents')
        .select('*', { count: 'exact', head: true })
        .eq('registration_status', 'belum_lengkap')

      const { count: lengkapCount } = await supabase
        .from('documents')
        .select('*', { count: 'exact', head: true })
        .eq('registration_status', 'lengkap')

      const { count: terverifikasiCount } = await supabase
        .from('documents')
        .select('*', { count: 'exact', head: true })
        .eq('registration_status', 'terverifikasi')

      setStats({
        total: totalCount || 0,
        belumLengkap: belumLengkapCount || 0,
        lengkap: lengkapCount || 0,
        terverifikasi: terverifikasiCount || 0
      })

      // 2. Ambil 5 data registrasi terbaru
      //    Embed hanya tabel detail yang jenis suratnya ada di master, supaya
      //    jenis baru yang tabelnya belum dibuat tidak membuat query gagal.
      const { data: tipeData } = await supabase.from('document_types').select('code')
      const kodeTersedia = (tipeData ?? []).map((t) => String(t.code))
      const embedDetail = detailEmbedSelect(kodeTersedia)
      const [{ data, error }, urut] = await Promise.all([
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
            )${embedDetail ? `,\n            ${embedDetail}` : ''}
          `)
          .order('created_at', { ascending: false })
          .order('id', { ascending: false })
          .limit(5),
        ambilNomorUrut(supabase)
      ])

      if (!error && data) {
        const rows = (data as unknown as Record<string, unknown>[]).map((row) => {
          const { nama, nik } = ambilPemohon(row)
          return {
            ...row,
            nama_pemohon: nama,
            nik_pemohon: nik,
            nomor_urut: urut.get(row.id as string)
          }
        })
        setRecentData(rows as unknown as DokumenRingkas[])
      }
    } catch (err) {
      console.error('Gagal memuat data dashboard:', err)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    let isMounted = true

    const initData = async () => {
      if (isMounted) {
        await loadDashboardData()
      }
    }

    initData()

    return () => {
      isMounted = false
    }
  }, [])

  const statCards = [
    {
      title: 'Total Registrasi',
      value: stats.total,
      desc: 'Surat masuk & keluar',
      icon: FileText,
      color: 'text-sky-200'
    },
    {
      title: 'Belum Lengkap',
      value: stats.belumLengkap,
      desc: 'Menunggu berkas',
      icon: Clock,
      color: 'text-amber-300'
    },
    {
      title: 'Lengkap',
      value: stats.lengkap,
      desc: 'Siap diverifikasi',
      icon: CheckCircle2,
      color: 'text-sky-300'
    },
    {
      title: 'Terverifikasi',
      value: stats.terverifikasi,
      desc: 'Siap diarsipkan Modul B',
      icon: FileCheck,
      color: 'text-emerald-300'
    }
  ]

  return (
    <div className="p-8 space-y-8 bg-slate-50 min-h-screen">
      {/* Header Utama */}
      <PageHeader
        icon={LayoutDashboard}
        title="Dashboard Registrasi Surat"
        description="Ringkasan pelayanan dan registrasi dokumen Administrasi Desa Cibodas."
        action={
          <Link
            href="/modul-a/registrasi/baru"
            className="inline-flex items-center gap-2 rounded-lg bg-white px-4 py-2.5 text-xs font-semibold text-brand-800 shadow-sm transition-all hover:bg-brand-50"
          >
            <PlusCircle className="w-4 h-4" />
            Registrasi Surat Baru
          </Link>
        }
      />

      {/* Grid Statistik Kartu */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {statCards.map((item, idx) => {
          const Icon = item.icon
          return (
            <div
              key={idx}
              className="flex flex-col justify-between rounded-xl border border-brand-900/20 bg-gradient-to-br from-brand-800 via-brand-700 to-slate-500 p-5 text-white shadow-md shadow-brand-900/10 transition-transform hover:-translate-y-0.5"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-white/80">{item.title}</span>
                <div className={`rounded-lg border border-white/15 bg-white/10 p-2 ${item.color}`}>
                  <Icon className="w-4 h-4" />
                </div>
              </div>
              <div className="mt-4">
                <div className="text-3xl font-extrabold tracking-tight text-white">
                  {loading ? (
                    <RefreshCw className="w-5 h-5 animate-spin text-white/50 my-1" />
                  ) : (
                    item.value
                  )}
                </div>
                <p className="mt-1 text-[11px] text-white/65">{item.desc}</p>
              </div>
            </div>
          )
        })}
      </div>

      {/* Tabel Aktivitas Terbaru Langsung Data Real */}
      <div className="bg-white border border-slate-200/80 rounded-xl shadow-sm overflow-hidden">
        <div className="p-5 border-b border-slate-100 flex items-center justify-between">
          <div>
            <h3 className="font-bold text-slate-800 text-sm">Aktivitas Registrasi Terbaru</h3>
            <p className="text-xs text-slate-400 mt-0.5">
              5 transaksi registrasi surat terakhir yang diinputkan oleh staf desa.
            </p>
          </div>
          <Link
            href="/modul-a/registrasi/data"
            className="text-xs font-semibold text-blue-600 hover:text-blue-700 flex items-center gap-1 transition-colors"
          >
            Lihat Semua <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50/80 border-b border-slate-100 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              <tr>
                <th className="px-5 py-3.5 w-14">No</th>
                <th className="px-5 py-3.5">No. Surat</th>
                <th className="px-5 py-3.5">Jenis Surat</th>
                <th className="px-5 py-3.5">Pemohon</th>
                <th className="px-5 py-3.5">Tanggal</th>
                <th className="px-5 py-3.5">Status</th>
                <th className="px-5 py-3.5 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              {loading ? (
                <tr>
                  <td colSpan={7} className="px-5 py-8 text-center text-slate-400">
                    <RefreshCw className="w-5 h-5 animate-spin mx-auto mb-2 text-blue-600" />
                    Memuat aktivitas terbaru...
                  </td>
                </tr>
              ) : recentData.length > 0 ? (
                recentData.map((row, idx) => (
                  <tr key={row.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="px-5 py-3.5 font-semibold text-slate-500 tabular-nums">{row.nomor_urut ?? idx + 1}</td>
                    <td className="px-5 py-3.5 font-mono font-bold text-blue-900">
                      {row.nomor || row.nomor_register || '-'}
                    </td>
                    <td className="px-5 py-3.5">
                      <span className="bg-slate-100 text-slate-800 px-2 py-0.5 rounded font-medium text-[11px]">
                        {row.document_types?.name || 'Surat Pelayanan'}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 font-semibold text-slate-800">
                      {row.nama_pemohon || '-'}
                    </td>
                    <td className="px-5 py-3.5 text-slate-500">
                      {row.tanggal ? new Date(row.tanggal).toLocaleDateString('id-ID', {
                        day: '2-digit',
                        month: 'short',
                        year: 'numeric'
                      }) : '-'}
                    </td>
                    <td className="px-5 py-3.5">
                      <span
                        className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${
                          STATUS_BADGE[row.registration_status] ?? STATUS_BADGE_DEFAULT
                        }`}
                      >
                        ● {(registrationStatusLabel[row.registration_status] ?? row.registration_status ?? '-').toUpperCase()}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <Link
                          href={`/modul-a/registrasi/data/${row.id}`}
                          className="p-1 text-slate-500 hover:text-blue-600 hover:bg-slate-100 rounded transition-colors"
                          title="Lihat Detail"
                        >
                          <Eye className="w-4 h-4" />
                        </Link>
                        <Link
                          href={`/modul-a/registrasi/data/${row.id}/edit`}
                          className="p-1 text-slate-500 hover:text-amber-600 hover:bg-slate-100 rounded transition-colors"
                          title="Edit Surat"
                        >
                          <Edit className="w-4 h-4" />
                        </Link>
                      </div>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={7} className="px-5 py-8 text-center text-slate-400">
                    Belum ada data registrasi surat.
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