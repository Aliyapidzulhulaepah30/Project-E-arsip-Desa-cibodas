'use client'

import { useState, useEffect, useCallback, useRef } from 'react'
import Link from 'next/link'
import { createClient } from '@/utils/supabase/client'
import { registrationStatusLabel, detailEmbedSelect, ambilPemohon, skTypes, kodeSuratAktif } from '@/lib/sk-types'
import { PageHeader } from '@/components/modul-a/PageHeader'
import { ambilNomorUrut } from '@/lib/nomor-urut'
import { useFeedback } from '@/components/ui/Feedback'
import {
  PlusCircle,
  Search,
  Eye,
  Edit,
  Printer,
  Trash2,
  Lock,
  RefreshCw,
  FileText,
  ChevronLeft,
  ChevronRight,
  FilterX,
} from 'lucide-react'

interface DokumenSurat {
  id: string
  nomor_urut?: number
  nomor_register: string | null
  nomor: string | null
  nama_pemohon: string | null
  nik_pemohon: string | null
  tanggal: string | null
  registration_status: string
  document_types?: {
    name: string
  } | null
}

interface JenisSurat {
  id: number
  name: string
}

const PER_HALAMAN = 10

// Warna badge per status (kelas ditulis utuh supaya terdeteksi Tailwind)
const STATUS_BADGE: Record<string, string> = {
  belum_lengkap: 'bg-amber-50 text-amber-700 border-amber-200',
  lengkap: 'bg-blue-50 text-blue-700 border-blue-200',
  menunggu_pengarsipan: 'bg-blue-50 text-blue-700 border-blue-200',
  terverifikasi: 'bg-emerald-50 text-emerald-700 border-emerald-200',
}
const STATUS_BADGE_DEFAULT = 'bg-slate-50 text-slate-600 border-slate-200'

const filterClass =
  '[color-scheme:light] w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-600'

export default function DataSuratPage() {
  const { toast, confirm } = useFeedback()

  const [data, setData] = useState<DokumenSurat[]>([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [jenisList, setJenisList] = useState<JenisSurat[]>([])

  const [cari, setCari] = useState('')
  const [cariAktif, setCariAktif] = useState('')
  const [status, setStatus] = useState('')
  const [jenis, setJenis] = useState('')
  const [dari, setDari] = useState('')
  const [sampai, setSampai] = useState('')
  const [halaman, setHalaman] = useState(1)
  const [reloadKey, setReloadKey] = useState(0)

  const reqId = useRef(0)

  // Daftar jenis surat untuk dropdown filter
  useEffect(() => {
    const supabase = createClient()
    supabase
      .from('document_types')
      .select('id, code, name')
      .order('name')
      .then(({ data: rows }) =>
        setJenisList(
          ((rows ?? []) as (JenisSurat & { code: string })[])
            .filter((r) => kodeSuratAktif.includes(r.code))
            .map(({ id, name }) => ({ id, name }))
        )
      )
  }, [])

  // Pencarian ditunda sebentar agar tidak query setiap ketikan
  useEffect(() => {
    const t = setTimeout(() => {
      setCariAktif(cari.trim())
      setHalaman(1)
    }, 400)
    return () => clearTimeout(t)
  }, [cari])

  const muat = useCallback(async () => {
    const id = ++reqId.current
    setLoading(true)
    setErrorMsg(null)
    try {
      const supabase = createClient()

      // Jenis surat yang ada di master. Tabel detail jenis lain (mis. jenis baru
      // yang tabelnya belum dibuat) tidak di-embed supaya query tidak gagal.
      const { data: tipeData } = await supabase.from('document_types').select('code')
      const kodeTersedia = (tipeData ?? []).map((t) => String(t.code))
      const tipeTersedia = skTypes.filter((t) => kodeTersedia.includes(t.code))
      const embedDetail = detailEmbedSelect(kodeTersedia)

      // Nama & NIK pemohon ada di tabel detail tiap jenis surat -> cari dulu di sana
      let idDariPemohon: string[] = []
      const q = cariAktif.replace(/[,()%*\\]/g, ' ').trim()
      if (q) {
        const hasil = await Promise.all(
          tipeTersedia.flatMap((t) => {
            const kolom = [t.namaColumn, t.nikColumn].filter(Boolean) as string[]
            if (kolom.length === 0) return []
            return [
              supabase
                .from(t.detailTable)
                .select('document_id')
                .or(kolom.map((k) => `${k}.ilike.%${q}%`).join(','))
                .limit(200),
            ]
          })
        )
        idDariPemohon = hasil.flatMap((r) =>
          ((r.data ?? []) as { document_id: string }[]).map((x) => x.document_id)
        )
      }

      let query = supabase
        .from('documents')
        .select(
          `
            id,
            nomor_register,
            nomor,
            tanggal,
            registration_status,
            document_types (
              name,
              code
            )${embedDetail ? `,\n            ${embedDetail}` : ''}
          `,
          { count: 'exact' }
        )

      if (status) query = query.eq('registration_status', status)
      if (jenis) query = query.eq('document_type_id', Number(jenis))
      if (dari) query = query.gte('tanggal', dari)
      if (sampai) query = query.lte('tanggal', sampai)
      if (q) {
        const kondisi = [`nomor_register.ilike.%${q}%`, `nomor.ilike.%${q}%`]
        if (idDariPemohon.length > 0) kondisi.push(`id.in.(${idDariPemohon.join(',')})`)
        query = query.or(kondisi.join(','))
      }

      const mulai = (halaman - 1) * PER_HALAMAN
      const [{ data: list, error, count }, urut] = await Promise.all([
        query
          .order('created_at', { ascending: false })
          .order('id', { ascending: false })
          .range(mulai, mulai + PER_HALAMAN - 1),
        ambilNomorUrut(supabase),
      ])

      if (id !== reqId.current) return // ada permintaan yang lebih baru
      if (error) {
        setErrorMsg(error.message)
        return
      }

      const jumlah = count ?? 0
      // Halaman terakhir ikut habis (mis. setelah hapus) -> mundur satu halaman
      if ((list ?? []).length === 0 && jumlah > 0 && halaman > 1) {
        setHalaman(Math.ceil(jumlah / PER_HALAMAN))
        return
      }

      const rows = ((list ?? []) as unknown as Record<string, unknown>[]).map((row) => {
        const { nama, nik } = ambilPemohon(row)
        return { ...row, nama_pemohon: nama, nik_pemohon: nik, nomor_urut: urut.get(row.id as string) }
      })
      setData(rows as unknown as DokumenSurat[])
      setTotal(jumlah)
    } catch (err) {
      if (id === reqId.current) {
        console.error('Error fetching list:', err)
        setErrorMsg(err instanceof Error ? err.message : 'Gagal memuat data.')
      }
    } finally {
      if (id === reqId.current) setLoading(false)
    }
  }, [cariAktif, status, jenis, dari, sampai, halaman])

  useEffect(() => {
    // Ditunda satu tick agar pembaruan state tidak terjadi sinkron di dalam effect
    const t = setTimeout(muat, 0)
    return () => clearTimeout(t)
  }, [muat, reloadKey])

  const ubahFilter = (fn: () => void) => {
    fn()
    setHalaman(1)
  }

  const adaFilter = !!(cari || status || jenis || dari || sampai)
  const resetFilter = () => {
    setCari('')
    setCariAktif('')
    setStatus('')
    setJenis('')
    setDari('')
    setSampai('')
    setHalaman(1)
  }

  const hapus = (row: DokumenSurat) => {
    confirm({
      title: 'Hapus surat ini?',
      tone: 'danger',
      confirmLabel: 'Ya, hapus permanen',
      message: (
        <>
          Surat <strong className="text-slate-700">{row.document_types?.name ?? ''}</strong>
          {(row.nomor || row.nomor_register) && <> No. <span className="font-mono">{row.nomor || row.nomor_register}</span></>}
          {row.nama_pemohon && <> atas nama <strong className="text-slate-700">{row.nama_pemohon}</strong></>} beserta
          seluruh rincian dan riwayatnya akan dihapus permanen dan tidak bisa dikembalikan.
        </>
      ),
      onConfirm: async () => {
        const supabase = createClient()
        const { data: terhapus, error } = await supabase
          .from('documents')
          .delete()
          .eq('id', row.id)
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
        setReloadKey((k) => k + 1)
      },
    })
  }

  const totalHalaman = Math.max(1, Math.ceil(total / PER_HALAMAN))
  const dariNo = total === 0 ? 0 : (halaman - 1) * PER_HALAMAN + 1
  const sampaiNo = Math.min(halaman * PER_HALAMAN, total)

  return (
    <div className="p-8 space-y-6 bg-slate-50 min-h-screen">
      <PageHeader
        icon={FileText}
        title="Data Registrasi Surat"
        description="Daftar seluruh dokumen dan permohonan surat pelayanan desa."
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

      <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
        {/* Pencarian & filter */}
        <div className="p-4 border-b border-slate-100 bg-slate-50/50 space-y-3">
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
            <div className="relative w-full sm:w-96">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                placeholder="Cari No. Surat, Pemohon, NIK..."
                value={cari}
                onChange={(e) => setCari(e.target.value)}
                className="[color-scheme:light] w-full pl-9 pr-4 py-2 bg-white border border-slate-200 rounded-lg text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>
            <span className="text-xs text-slate-500 font-medium self-end sm:self-center">
              Total: <strong className="text-slate-900">{total}</strong> Data
            </span>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_1fr_1fr_auto] lg:items-end">
            <label className="block">
              <span className="mb-1 block text-[11px] font-semibold text-slate-500">Status</span>
              <select value={status} onChange={(e) => ubahFilter(() => setStatus(e.target.value))} className={filterClass}>
                <option value="">Semua status</option>
                <option value="belum_lengkap">Belum Lengkap</option>
                <option value="lengkap">Lengkap</option>
                <option value="terverifikasi">Terverifikasi</option>
              </select>
            </label>
            <label className="block">
              <span className="mb-1 block text-[11px] font-semibold text-slate-500">Jenis Surat</span>
              <select value={jenis} onChange={(e) => ubahFilter(() => setJenis(e.target.value))} className={filterClass}>
                <option value="">Semua jenis</option>
                {jenisList.map((j) => (
                  <option key={j.id} value={j.id}>{j.name}</option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="mb-1 block text-[11px] font-semibold text-slate-500">Tanggal dari</span>
              <input type="date" value={dari} max={sampai || undefined} onChange={(e) => ubahFilter(() => setDari(e.target.value))} className={filterClass} />
            </label>
            <label className="block">
              <span className="mb-1 block text-[11px] font-semibold text-slate-500">Tanggal sampai</span>
              <input type="date" value={sampai} min={dari || undefined} onChange={(e) => ubahFilter(() => setSampai(e.target.value))} className={filterClass} />
            </label>
            <button
              onClick={resetFilter}
              disabled={!adaFilter}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-600 transition-colors hover:bg-slate-50 disabled:opacity-40"
            >
              <FilterX className="h-3.5 w-3.5" /> Reset
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-5 py-3.5 w-14">No</th>
                <th className="px-5 py-3.5">No. Surat</th>
                <th className="px-5 py-3.5">Jenis Surat</th>
                <th className="px-5 py-3.5">Pemohon & NIK</th>
                <th className="px-5 py-3.5">Tanggal</th>
                <th className="px-5 py-3.5">Status</th>
                <th className="px-5 py-3.5 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              {loading ? (
                <tr>
                  <td colSpan={7} className="px-5 py-12 text-center text-slate-400">
                    <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-blue-600" />
                    <span>Memuat daftar surat...</span>
                  </td>
                </tr>
              ) : errorMsg ? (
                <tr>
                  <td colSpan={7} className="px-5 py-10 text-center">
                    <p className="text-sm font-semibold text-slate-800">Gagal memuat data</p>
                    <p className="mt-1 text-xs text-slate-500">{errorMsg}</p>
                    <button
                      onClick={() => setReloadKey((k) => k + 1)}
                      className="mt-3 rounded-lg bg-brand-700 px-4 py-2 text-xs font-semibold text-white hover:bg-brand-800"
                    >
                      Coba lagi
                    </button>
                  </td>
                </tr>
              ) : data.length > 0 ? (
                data.map((row) => (
                  <tr key={row.id} className="hover:bg-slate-50 transition-colors">
                    <td className="px-5 py-3.5 font-semibold text-slate-500 tabular-nums">{row.nomor_urut ?? '-'}</td>
                    <td className="px-5 py-3.5 font-mono font-bold text-blue-900">
                      {row.nomor || row.nomor_register || '-'}
                    </td>
                    <td className="px-5 py-3.5 font-medium text-slate-800">
                      {row.document_types?.name || 'Surat Pelayanan'}
                    </td>
                    <td className="px-5 py-3.5">
                      <p className="font-semibold text-slate-900">{row.nama_pemohon || '-'}</p>
                      <p className="font-mono text-[10px] text-slate-400">{row.nik_pemohon || '-'}</p>
                    </td>
                    <td className="px-5 py-3.5 text-slate-500">
                      {row.tanggal
                        ? new Date(row.tanggal).toLocaleDateString('id-ID', {
                            day: '2-digit',
                            month: 'short',
                            year: 'numeric'
                          })
                        : '-'}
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
                          title="Lihat Detail Surat"
                        >
                          <Eye className="w-4 h-4" />
                        </Link>
                        <Link
                          href={`/modul-a/registrasi/data/${row.id}/cetak`}
                          className="p-1 text-slate-500 hover:text-brand-700 hover:bg-slate-100 rounded transition-colors"
                          title="Cetak Surat"
                        >
                          <Printer className="w-4 h-4" />
                        </Link>
                        <Link
                          href={`/modul-a/registrasi/data/${row.id}/edit`}
                          className="p-1 text-slate-500 hover:text-amber-600 hover:bg-slate-100 rounded transition-colors"
                          title="Edit & Verifikasi Surat"
                        >
                          <Edit className="w-4 h-4" />
                        </Link>
                        {row.registration_status === 'terverifikasi' ? (
                          <span className="p-1 text-slate-300" title="Surat terverifikasi dikunci dan tidak bisa dihapus">
                            <Lock className="w-4 h-4" />
                          </span>
                        ) : (
                          <button
                            onClick={() => hapus(row)}
                            className="p-1 text-slate-500 hover:text-red-600 hover:bg-red-50 rounded transition-colors"
                            title="Hapus Surat"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={7} className="px-5 py-10 text-center text-slate-400">
                    {adaFilter
                      ? 'Tidak ada surat yang cocok dengan pencarian/filter ini.'
                      : 'Belum ada data registrasi surat.'}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {total > 0 && (
          <div className="flex flex-col items-center justify-between gap-3 border-t border-slate-100 bg-slate-50/50 px-4 py-3 sm:flex-row">
            <p className="text-xs text-slate-500">
              Menampilkan <strong className="text-slate-800">{dariNo}–{sampaiNo}</strong> dari{' '}
              <strong className="text-slate-800">{total}</strong> data
            </p>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setHalaman((h) => Math.max(1, h - 1))}
                disabled={halaman <= 1 || loading}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-40"
              >
                <ChevronLeft className="h-3.5 w-3.5" /> Sebelumnya
              </button>
              <span className="px-2 text-xs font-medium text-slate-600">
                Halaman {halaman} / {totalHalaman}
              </span>
              <button
                onClick={() => setHalaman((h) => Math.min(totalHalaman, h + 1))}
                disabled={halaman >= totalHalaman || loading}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-40"
              >
                Berikutnya <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}