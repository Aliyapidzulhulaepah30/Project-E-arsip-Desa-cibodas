import Link from 'next/link'
import {
  BarChart3,
  CheckCircle2,
  ChevronRight,
  Eye,
  FileText,
  FolderArchive,
  Inbox,
  X,
} from 'lucide-react'
import { createClient } from '@/utils/supabase/server'
import {
  ambilPemohon,
  detailEmbedSelect,
  getSkType,
  isKodeSuratAktif,
  registrationStatusLabel,
} from '@/lib/sk-types'
import { PageHeader } from '@/components/modul-a/PageHeader'

// Warna badge per status (kelas ditulis utuh supaya terdeteksi Tailwind)
const STATUS_BADGE: Record<string, string> = {
  belum_lengkap: 'bg-amber-50 text-amber-700 border-amber-200',
  lengkap: 'bg-blue-50 text-blue-700 border-blue-200',
  menunggu_pengarsipan: 'bg-blue-50 text-blue-700 border-blue-200',
  terverifikasi: 'bg-emerald-50 text-emerald-700 border-emerald-200',
}
const STATUS_BADGE_DEFAULT = 'bg-slate-50 text-slate-600 border-slate-200'

export default async function RekapRegistrasiPage({
  searchParams,
}: {
  searchParams: Promise<{ jenis?: string; status?: string }>
}) {
  const { jenis, status } = await searchParams
  const supabase = await createClient()
  const { data: docTypesRaw } = await supabase.from('document_types').select('id, code, name')
  const docTypes = (docTypesRaw ?? []).filter((d) => isKodeSuratAktif(d.code))
  // Nama pemohon ada di tabel detail tiap jenis surat -> embed tabel detail.
  // Disimpan di variabel bertipe string agar parser tipe Supabase tidak
  // menganggapnya literal select.
  const embedDetail = detailEmbedSelect(docTypes.map((d) => d.code))
  const kolomSelect: string = `id, nomor_register, nomor, tanggal, document_type_id, registration_status${
    embedDetail ? `, ${embedDetail}` : ''
  }`
  const { data: rowsRaw } = await supabase
    .from('documents')
    .select(kolomSelect)
    .order('tanggal', { ascending: false })
  const rows = (rowsRaw ?? []) as unknown as {
    id: string
    nomor_register: string | null
    nomor: string | null
    tanggal: string | null
    document_type_id: number
    registration_status: string
  }[]

  const total = rows?.length ?? 0

  const perJenis: Record<number, number> = {}
  const perStatus: Record<string, number> = {}
  for (const r of rows ?? []) {
    perJenis[r.document_type_id] = (perJenis[r.document_type_id] ?? 0) + 1
    perStatus[r.registration_status] = (perStatus[r.registration_status] ?? 0) + 1
  }

  const maxJenis = Math.max(1, ...Object.values(perJenis))
  const maxStatus = Math.max(1, ...Object.values(perStatus))
  const persen = (n: number) => (total > 0 ? Math.round((n / total) * 100) : 0)

  const namaJenis = (id: number) => {
    const dt = docTypes?.find((d) => d.id === id)
    return dt ? getSkType(dt.code)?.label ?? dt.name : '-'
  }
  const adaPilihan = Boolean(jenis || status)
  const daftar = (rows ?? [])
    .filter(
      (r) =>
        (!jenis || String(r.document_type_id) === jenis) &&
        (!status || r.registration_status === status)
    )
    .map((r) => {
      const { nama } = ambilPemohon(r as unknown as Record<string, unknown>)
      return { ...r, nama_pemohon: nama }
    })
  const judulDaftar = jenis
    ? namaJenis(Number(jenis))
    : registrationStatusLabel[status ?? ''] ?? ''

  const ringkasan = [
    {
      label: 'Total Surat',
      nilai: total,
      desc: 'Seluruh surat teregistrasi',
      icon: FileText,
    },
    {
      label: 'Jenis Surat',
      nilai: docTypes?.length ?? 0,
      desc: 'Jenis surat pelayanan',
      icon: FolderArchive,
    },
    {
      label: 'Terverifikasi',
      nilai: perStatus['terverifikasi'] ?? 0,
      desc: 'Siap diarsipkan Modul B',
      icon: CheckCircle2,
    },
  ]

  return (
    <div className="min-h-screen space-y-6 bg-white p-8">
      <PageHeader
        icon={BarChart3}
        title="Rekap Registrasi"
        description={`Total ${total} surat teregistrasi di seluruh jenis`}
        action={
          <Link
            href="/modul-a/registrasi/data"
            className="inline-flex items-center gap-2 rounded-lg bg-white px-4 py-2.5 text-xs font-semibold text-brand-800 shadow-sm transition-all hover:bg-brand-50"
          >
            <FileText className="h-4 w-4" />
            Lihat Data Surat
          </Link>
        }
      />

      {/* Ringkasan singkat */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        {ringkasan.map((item) => {
          const Icon = item.icon
          return (
            <div
              key={item.label}
              className="flex items-center gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition-shadow hover:shadow-md"
            >
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
                <Icon className="h-5 w-5" />
              </span>
              <div className="min-w-0">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  {item.label}
                </p>
                <p className="text-2xl font-extrabold leading-tight text-brand-900 tabular-nums">
                  {item.nilai}
                </p>
                <p className="truncate text-[11px] text-slate-500">{item.desc}</p>
              </div>
            </div>
          )
        })}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Rekap per jenis surat */}
        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="flex items-center gap-3 border-b border-slate-100 px-5 py-4">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-700">
              <FolderArchive className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <h2 className="text-sm font-bold text-brand-900">Rekap per Jenis Surat</h2>
              <p className="text-[11px] text-slate-400">Klik satu jenis untuk melihat daftarnya</p>
            </div>
          </div>
          <div className="space-y-1 p-3">
            {(docTypes ?? []).length > 0 ? (
              (docTypes ?? []).map((dt) => {
                const jumlah = perJenis[dt.id] ?? 0
                const label = getSkType(dt.code)?.label ?? dt.name
                const aktif = jenis === String(dt.id)
                return (
                  <Link
                    key={dt.id}
                    href={`?jenis=${dt.id}#daftar`}
                    className={`group block rounded-xl px-3 py-2.5 transition-colors ${
                      aktif ? 'bg-brand-50 ring-1 ring-brand-200' : 'hover:bg-slate-50'
                    }`}
                  >
                    <div className="mb-1.5 flex items-center justify-between gap-3 text-sm">
                      <span className="flex min-w-0 items-center gap-1.5 font-medium text-slate-700">
                        <span className="truncate">{label}</span>
                        <ChevronRight
                          className={`h-3.5 w-3.5 shrink-0 transition-transform ${
                            aktif ? 'text-brand-600' : 'text-slate-300 group-hover:translate-x-0.5'
                          }`}
                        />
                      </span>
                      <span className="shrink-0 text-right">
                        <span className="font-bold text-brand-900 tabular-nums">{jumlah}</span>
                        <span className="ml-1 text-[10px] font-medium text-slate-400 tabular-nums">
                          ({persen(jumlah)}%)
                        </span>
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-brand-700 to-brand-400 transition-all"
                        style={{ width: `${(jumlah / maxJenis) * 100}%` }}
                      />
                    </div>
                  </Link>
                )
              })
            ) : (
              <p className="px-3 py-6 text-center text-xs text-slate-400">
                Belum ada jenis surat.
              </p>
            )}
          </div>
        </section>

        {/* Rekap per status */}
        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="flex items-center gap-3 border-b border-slate-100 px-5 py-4">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-modulA-50 text-modulA-600">
              <BarChart3 className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <h2 className="text-sm font-bold text-brand-900">Rekap per Status Registrasi</h2>
              <p className="text-[11px] text-slate-400">Klik satu status untuk melihat daftarnya</p>
            </div>
          </div>
          <div className="space-y-1 p-3">
            {Object.entries(registrationStatusLabel).map(([value, label]) => {
              const jumlah = perStatus[value] ?? 0
              const aktif = status === value
              return (
                <Link
                  key={value}
                  href={`?status=${value}#daftar`}
                  className={`group block rounded-xl px-3 py-2.5 transition-colors ${
                    aktif ? 'bg-modulA-50 ring-1 ring-modulA-200' : 'hover:bg-slate-50'
                  }`}
                >
                  <div className="mb-1.5 flex items-center justify-between gap-3 text-sm">
                    <span className="flex min-w-0 items-center gap-1.5 font-medium text-slate-700">
                      <span className="truncate">{label}</span>
                      <ChevronRight
                        className={`h-3.5 w-3.5 shrink-0 transition-transform ${
                          aktif ? 'text-modulA-600' : 'text-slate-300 group-hover:translate-x-0.5'
                        }`}
                      />
                    </span>
                    <span className="shrink-0 text-right">
                      <span className="font-bold text-brand-900 tabular-nums">{jumlah}</span>
                      <span className="ml-1 text-[10px] font-medium text-slate-400 tabular-nums">
                        ({persen(jumlah)}%)
                      </span>
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-modulA-600 to-modulA-400 transition-all"
                      style={{ width: `${(jumlah / maxStatus) * 100}%` }}
                    />
                  </div>
                </Link>
              )
            })}
          </div>
        </section>
      </div>

      {adaPilihan && (
        <section
          id="daftar"
          className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"
        >
          <div className="flex items-center justify-between gap-4 border-b border-slate-100 px-5 py-4">
            <div className="flex min-w-0 items-center gap-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-700">
                <FileText className="h-4 w-4" />
              </span>
              <div className="min-w-0">
                <h2 className="truncate text-sm font-bold text-brand-900">
                  {judulDaftar}
                </h2>
                <p className="text-[11px] text-slate-400">{daftar.length} surat ditemukan</p>
              </div>
            </div>
            <Link
              href="/modul-a/laporan/rekap"
              className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 transition-colors hover:bg-slate-50"
            >
              <X className="h-3.5 w-3.5" /> Tutup
            </Link>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="w-14 px-5 py-3.5">No</th>
                  <th className="px-5 py-3.5">No. Surat</th>
                  <th className="px-5 py-3.5">Jenis Surat</th>
                  <th className="px-5 py-3.5">Nama Pemohon</th>
                  <th className="px-5 py-3.5">Tanggal</th>
                  <th className="px-5 py-3.5">Status</th>
                  <th className="px-5 py-3.5 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-700">
                {daftar.map((r, idx) => (
                  <tr key={r.id} className="transition-colors hover:bg-brand-50/40">
                    <td className="px-5 py-3.5 font-semibold text-slate-500 tabular-nums">
                      {idx + 1}
                    </td>
                    <td className="px-5 py-3.5 font-mono font-bold text-blue-900">
                      {r.nomor || r.nomor_register || '-'}
                    </td>
                    <td className="px-5 py-3.5 font-medium text-slate-800">
                      {namaJenis(r.document_type_id)}
                    </td>
                    <td className="px-5 py-3.5 font-semibold text-slate-900">
                      {r.nama_pemohon || '-'}
                    </td>
                    <td className="px-5 py-3.5 text-slate-500">
                      {r.tanggal
                        ? new Date(r.tanggal).toLocaleDateString('id-ID', {
                            day: '2-digit',
                            month: 'short',
                            year: 'numeric',
                          })
                        : '-'}
                    </td>
                    <td className="px-5 py-3.5">
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${
                          STATUS_BADGE[r.registration_status] ?? STATUS_BADGE_DEFAULT
                        }`}
                      >
                        ●{' '}
                        {(
                          registrationStatusLabel[r.registration_status] ??
                          r.registration_status ??
                          '-'
                        ).toUpperCase()}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <Link
                        href={`/modul-a/registrasi/data/${r.id}`}
                        className="inline-flex items-center gap-1 rounded-lg border border-brand-200 bg-white px-3 py-1.5 text-[11px] font-semibold text-brand-700 transition-colors hover:bg-brand-50"
                      >
                        <Eye className="h-3.5 w-3.5" /> Lihat
                      </Link>
                    </td>
                  </tr>
                ))}
                {daftar.length === 0 && (
                  <tr>
                    <td colSpan={7} className="px-5 py-12 text-center">
                      <Inbox className="mx-auto mb-2 h-8 w-8 text-slate-300" />
                      <p className="text-sm font-semibold text-slate-600">Belum ada surat.</p>
                      <p className="mt-1 text-xs text-slate-400">
                        Belum ada surat yang cocok dengan pilihan ini.
                      </p>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  )
}
