'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { createClient } from '@/utils/supabase/client'
import {
  Archive,
  ArrowRight,
  BookOpen,
  Inbox,
  LayoutDashboard,
  MapPinned,
  RefreshCw,
  ScanBarcode,
} from 'lucide-react'
import { PageHeader } from '@/components/layout/PageHeader'
import type { DocumentLogAction } from '@/types/database'

type DokumenLog = {
  nomor_register: string | null
  document_types: { name: string } | { name: string }[] | null
}

type BarisAktivitas = {
  id: string
  action: DocumentLogAction
  description: string | null
  performed_by: string | null
  created_at: string
  documents: DokumenLog | DokumenLog[] | null
}

const LABEL_AKSI: Record<string, string> = {
  arsip: 'Diarsipkan',
  pindah: 'Dipindah',
  pinjam: 'Dipinjam',
  kembali: 'Dikembalikan',
}

const WARNA_AKSI: Record<string, string> = {
  arsip: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  pindah: 'bg-sky-50 text-sky-700 border-sky-200',
  pinjam: 'bg-amber-50 text-amber-700 border-amber-200',
  kembali: 'bg-slate-50 text-slate-700 border-slate-200',
}

function relasi<T>(nilai: unknown): T | null {
  if (Array.isArray(nilai)) return (nilai[0] as T | undefined) ?? null
  if (nilai && typeof nilai === 'object') return nilai as T
  return null
}

function formatWaktu(waktu: string) {
  return new Date(waktu).toLocaleString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export default function DashboardModulB() {
  const [stats, setStats] = useState({
    belumDiarsipkan: 0,
    sudahDiarsipkan: 0,
    dipinjam: 0,
    sekatTerisi: 0,
    totalSekat: 0,
  })
  const [aktivitas, setAktivitas] = useState<BarisAktivitas[]>([])
  const [namaPelaku, setNamaPelaku] = useState<Map<string, string>>(new Map())
  const [memuat, setMemuat] = useState(true)
  const [galat, setGalat] = useState<string | null>(null)

  useEffect(() => {
    let aktif = true

    const muatDashboard = async () => {
      try {
        const supabase = createClient()

        const [belumRes, sudahRes, dipinjamRes, sekatRes, logRes] = await Promise.all([
          supabase
            .from('documents')
            .select('*', { count: 'exact', head: true })
            .eq('registration_status', 'terverifikasi')
            .is('lokasi_id', null),
          supabase
            .from('documents')
            .select('*', { count: 'exact', head: true })
            .not('lokasi_id', 'is', null),
          supabase
            .from('documents')
            .select('*', { count: 'exact', head: true })
            .eq('status', 'dipinjam'),
          supabase.from('locations').select('id, documents(id)'),
          supabase
            .from('document_logs')
            .select(
              'id, action, description, performed_by, created_at, documents(nomor_register, document_types(name))'
            )
            .in('action', ['arsip', 'pindah', 'pinjam', 'kembali'])
            .order('created_at', { ascending: false })
            .limit(5),
        ])

        if (!aktif) return

        const galatStatistik =
          belumRes.error || sudahRes.error || dipinjamRes.error || sekatRes.error

        if (galatStatistik) {
          console.error('Gagal memuat statistik dashboard:', galatStatistik.message)
        }

        if (logRes.error) {
          console.error('Gagal memuat aktivitas terbaru:', logRes.error.message)
        }

        const dataSekat = (sekatRes.data ?? []) as unknown as {
          id: string
          documents: { id: string }[] | null
        }[]

        setStats({
          belumDiarsipkan: belumRes.count ?? 0,
          sudahDiarsipkan: sudahRes.count ?? 0,
          dipinjam: dipinjamRes.count ?? 0,
          sekatTerisi: dataSekat.filter(
            (sekat) => Array.isArray(sekat.documents) && sekat.documents.length > 0
          ).length,
          totalSekat: dataSekat.length,
        })

        const barisLog = (logRes.data ?? []) as unknown as BarisAktivitas[]
        setAktivitas(barisLog)

        // Ambil nama pelaku dari profiles (email sebagai cadangan).
        const idsPelaku = Array.from(
          new Set(
            barisLog
              .map((log) => log.performed_by)
              .filter((id): id is string => Boolean(id))
          )
        )

        if (idsPelaku.length > 0) {
          const { data: dataProfil } = await supabase
            .from('profiles')
            .select('id, full_name, email')
            .in('id', idsPelaku)

          if (aktif && dataProfil) {
            setNamaPelaku(
              new Map(
                dataProfil.map((profil) => [
                  profil.id,
                  profil.full_name || profil.email || 'Staf',
                ])
              )
            )
          }
        }

        setGalat(
          galatStatistik || logRes.error
            ? 'Sebagian data dashboard gagal dimuat. Periksa koneksi lalu muat ulang halaman.'
            : null
        )
      } catch (err) {
        console.error('Gagal memuat data dashboard:', err)
        if (aktif) {
          setGalat('Gagal memuat data dashboard. Periksa koneksi lalu muat ulang halaman.')
        }
      } finally {
        if (aktif) setMemuat(false)
      }
    }

    muatDashboard()

    return () => {
      aktif = false
    }
  }, [])

  const kartuStatistik = [
    {
      judul: 'Belum diarsipkan',
      nilai: String(stats.belumDiarsipkan),
      keterangan: 'Terverifikasi, belum ditempatkan',
      ikon: Inbox,
      warna: 'text-amber-200 border-white/15 bg-white/10',
    },
    {
      judul: 'Sudah diarsipkan',
      nilai: String(stats.sudahDiarsipkan),
      keterangan: 'Sudah punya lokasi sekat',
      ikon: Archive,
      warna: 'text-emerald-200 border-white/15 bg-white/10',
    },
    {
      judul: 'Dipinjam',
      nilai: String(stats.dipinjam),
      keterangan: 'Surat sedang di luar sekat',
      ikon: BookOpen,
      warna: 'text-sky-200 border-white/15 bg-white/10',
    },
    {
      judul: 'Sekat terisi',
      nilai: `${stats.sekatTerisi} / ${stats.totalSekat}`,
      keterangan: 'Map berisi dari total sekat',
      ikon: MapPinned,
      warna: 'text-slate-100 border-white/15 bg-white/10',
    },
  ]

  return (
    <div className="p-8 space-y-8 bg-slate-50 min-h-screen">
      <PageHeader
        accent="emerald"
        icon={LayoutDashboard}
        title="Dashboard Pengarsipan"
        description="Ringkasan arsip surat, peminjaman, dan lokasi sekat Modul B."
        action={
          <Link
            href="/modul-b/scan"
            className="inline-flex items-center gap-2 rounded-lg bg-white px-4 py-2.5 text-xs font-semibold text-emerald-800 shadow-sm transition-all hover:bg-emerald-50"
          >
            <ScanBarcode className="w-4 h-4" /> Scan barcode
          </Link>
        }
      />

      {galat && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          <RefreshCw className="w-4 h-4 mt-0.5 shrink-0" />
          <span>{galat}</span>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {kartuStatistik.map((kartu) => {
          const Ikon = kartu.ikon

          return (
            <div
              key={kartu.judul}
              className="flex flex-col justify-between rounded-xl border border-emerald-900/20 bg-gradient-to-br from-emerald-800 via-emerald-700 to-slate-600 p-5 text-white shadow-md shadow-emerald-900/10 transition-transform hover:-translate-y-0.5"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-white/80">{kartu.judul}</span>
                <div className={`p-2 rounded-lg border ${kartu.warna}`}>
                  <Ikon className="w-4 h-4" />
                </div>
              </div>
              <div className="mt-4">
                <div className="text-3xl font-extrabold text-white tracking-tight">
                  {memuat ? (
                    <RefreshCw className="w-5 h-5 animate-spin text-white/50 my-1" />
                  ) : (
                    kartu.nilai
                  )}
                </div>
                <p className="text-[11px] text-white/65 mt-1">{kartu.keterangan}</p>
              </div>
            </div>
          )
        })}
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-gradient-to-br from-slate-100 via-slate-50 to-white shadow-[0_16px_40px_-16px_rgba(15,23,42,0.18)]">
        <div className="p-5 border-b border-slate-100 flex items-center justify-between gap-4">
          <div>
            <h2 className="font-bold text-slate-800 text-sm">Aktivitas Arsip Terbaru</h2>
            <p className="text-xs text-slate-400 mt-0.5">
              5 aktivitas arsip, pindah, pinjam, dan kembali terakhir.
            </p>
          </div>
          <Link
            href="/modul-b/arsip"
            className="text-xs font-semibold text-emerald-600 hover:text-emerald-700 flex items-center gap-1 transition-colors shrink-0"
          >
            Lihat Arsip <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50/80 border-b border-slate-100 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              <tr>
                <th className="px-5 py-3.5">Waktu</th>
                <th className="px-5 py-3.5">Aktivitas</th>
                <th className="px-5 py-3.5">Surat</th>
                <th className="px-5 py-3.5">Keterangan</th>
                <th className="px-5 py-3.5">Pelaku</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              {memuat ? (
                <tr>
                  <td colSpan={5} className="px-5 py-8 text-center text-slate-400">
                    <RefreshCw className="w-5 h-5 animate-spin mx-auto mb-2 text-emerald-600" />
                    Memuat aktivitas terbaru...
                  </td>
                </tr>
              ) : aktivitas.length > 0 ? (
                aktivitas.map((log) => {
                  const dokumen = relasi<DokumenLog>(log.documents)
                  const jenis = relasi<{ name: string }>(dokumen?.document_types)

                  return (
                    <tr key={log.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="px-5 py-3.5 text-slate-500 whitespace-nowrap">
                        {formatWaktu(log.created_at)}
                      </td>
                      <td className="px-5 py-3.5">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold border ${
                            WARNA_AKSI[log.action] ??
                            'bg-slate-50 text-slate-600 border-slate-200'
                          }`}
                        >
                          {LABEL_AKSI[log.action] ?? log.action}
                        </span>
                      </td>
                      <td className="px-5 py-3.5">
                        <span className="font-mono font-bold text-emerald-700">
                          {dokumen?.nomor_register || '-'}
                        </span>
                        {jenis?.name && (
                          <span className="block text-[10px] text-slate-400">
                            {jenis.name}
                          </span>
                        )}
                      </td>
                      <td className="px-5 py-3.5 text-slate-600">
                        {log.description || '-'}
                      </td>
                      <td className="px-5 py-3.5 text-slate-600">
                        {log.performed_by
                          ? namaPelaku.get(log.performed_by) ?? 'Staf'
                          : 'Sistem'}
                      </td>
                    </tr>
                  )
                })
              ) : (
                <tr>
                  <td colSpan={5} className="px-5 py-10 text-center text-slate-400">
                    Belum ada aktivitas arsip.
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