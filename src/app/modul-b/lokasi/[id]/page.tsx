import Link from 'next/link'
import { notFound } from 'next/navigation'
import { AlertCircle, ArrowLeft, Inbox, MapPinned, Printer } from 'lucide-react'
import { createClient } from '@/utils/supabase/server'
import BarcodeSvg from '@/components/modul-b/BarcodeSvg'
import { ambilPemohon, detailEmbedSelect } from '@/lib/sk-types'
import { labelLokasi } from '@/lib/lokasi'
import type { ArchiveStatus, JenisMap } from '@/types/database'

type BarisSekat = {
  id: string
  kode: string
  jenis_map: JenisMap
  tahun: number
  bulan: number
  lemari: string | null
  catatan: string | null
  is_active: boolean
}

type BarisSurat = Record<string, unknown> & {
  id: string
  nomor_register: string | null
  nomor: string | null
  tanggal: string | null
  status: ArchiveStatus
  registration_status: string
  document_types: { name: string; code: string } | null
}

const BADGE_STATUS: Record<ArchiveStatus, { label: string; kelas: string }> = {
  tersedia: {
    label: 'Tersedia',
    kelas: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  },
  dipinjam: {
    label: 'Dipinjam',
    kelas: 'bg-amber-50 text-amber-700 border-amber-200',
  },
  hilang: {
    label: 'Hilang',
    kelas: 'bg-red-50 text-red-700 border-red-200',
  },
}

function formatTanggal(tanggal: string | null) {
  if (!tanggal) return '-'
  return new Date(tanggal).toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  })
}

export default async function DetailSekatPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  const supabase = await createClient()

  const { data: dataSekat, error: galatSekat } = await supabase
    .from('locations')
    .select('id, kode, jenis_map, tahun, bulan, lemari, catatan, is_active')
    .eq('id', id)
    .maybeSingle()

  if (galatSekat) throw galatSekat
  if (!dataSekat) notFound()

  const sekat = dataSekat as unknown as BarisSekat

  const { data: dataSurat, error: galatSurat } = await supabase
    .from('documents')
    .select(
      `id, nomor_register, nomor, tanggal, status, registration_status, document_types(name, code), ${detailEmbedSelect()}`
    )
    .eq('lokasi_id', sekat.id)
    .order('tanggal', { ascending: true })
    .order('nomor_register', { ascending: true })

  const daftarSurat = (dataSurat ?? []) as unknown as BarisSurat[]
  const jumlahDipinjam = daftarSurat.filter((surat) => surat.status === 'dipinjam').length

  return (
    <div className="p-8 space-y-6">
      <div className="rounded-2xl border border-emerald-900/20 bg-gradient-to-br from-emerald-800 via-emerald-700 to-slate-600 px-6 py-5 text-white shadow-md shadow-emerald-900/10">
        <Link
          href="/modul-b/lokasi"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-white/70 hover:text-white transition-colors"
        >
          <ArrowLeft className="w-4 h-4" /> Map &amp; Sekat
        </Link>

        <div className="mt-3 flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2.5">
              <MapPinned className="w-6 h-6 text-emerald-200" />
              {labelLokasi(sekat)}
              {!sekat.is_active && (
                <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-100 text-slate-500 border border-slate-200">
                  Nonaktif
                </span>
              )}
            </h1>

            <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-white/70">
              <span>
                Kode <span className="font-mono font-bold text-emerald-200">{sekat.kode}</span>
              </span>
              <span>{sekat.lemari || 'Lemari belum diisi'}</span>
            </p>

            {sekat.catatan && <p className="mt-1.5 text-xs text-white/70">{sekat.catatan}</p>}
          </div>

          <div className="flex w-full flex-col items-start gap-2.5 self-start sm:w-auto">
            <div className="w-full max-w-[16rem] rounded-lg border border-slate-200 bg-white px-3 py-2 shadow-sm">
              <BarcodeSvg value={sekat.kode} height={56} showText={false} />
              <p className="mt-1 text-center font-mono text-xs font-bold tracking-wide text-slate-800">
                {sekat.kode}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Link
                href={`/modul-b/lokasi/cetak?tahun=${sekat.tahun}&jenis=${sekat.jenis_map}`}
                className="inline-flex items-center gap-2 px-4 py-2.5 bg-white text-emerald-800 hover:bg-emerald-50 rounded-lg text-xs font-semibold shadow-sm transition-all"
              >
                <Printer className="w-4 h-4" /> Cetak label sekat ini
              </Link>
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/10 px-3 py-2 text-xs font-medium text-white">
                Jumlah surat: <strong className="text-white">{daftarSurat.length}</strong>
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/10 px-3 py-2 text-xs font-medium text-white">
                Dipinjam: <strong className="text-white">{jumlahDipinjam}</strong>
              </span>
            </div>
          </div>
        </div>
      </div>

      {galatSurat && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
          <span>Gagal memuat daftar surat di sekat ini. Periksa koneksi lalu muat ulang halaman.</span>
        </div>
      )}

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-gradient-to-br from-slate-100 via-slate-50 to-white shadow-[0_16px_40px_-16px_rgba(15,23,42,0.18)]">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-5 py-3.5">No. Register</th>
                <th className="px-5 py-3.5">Jenis</th>
                <th className="px-5 py-3.5">Pemohon</th>
                <th className="px-5 py-3.5">Tanggal</th>
                <th className="px-5 py-3.5">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              {daftarSurat.length > 0 ? (
                daftarSurat.map((surat) => {
                  const pemohon = ambilPemohon(surat)
                  const badge = BADGE_STATUS[surat.status]

                  return (
                    <tr key={surat.id} className="hover:bg-slate-50 transition-colors">
                      <td className="px-5 py-3.5">
                        <span className="font-mono font-bold text-emerald-700">
                          {surat.nomor_register || '-'}
                        </span>
                        {surat.nomor && (
                          <span className="block text-[11px] text-slate-400">{surat.nomor}</span>
                        )}
                      </td>
                      <td className="px-5 py-3.5 font-medium text-slate-800">
                        {surat.document_types?.name || '-'}
                      </td>
                      <td className="px-5 py-3.5">
                        <span className="block font-medium text-slate-800">
                          {pemohon.nama || '-'}
                        </span>
                        {pemohon.nik && (
                          <span className="block text-[11px] text-slate-400">{pemohon.nik}</span>
                        )}
                      </td>
                      <td className="px-5 py-3.5 text-slate-500">
                        {formatTanggal(surat.tanggal)}
                      </td>
                      <td className="px-5 py-3.5">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold border ${
                            badge?.kelas ?? 'bg-slate-50 text-slate-600 border-slate-200'
                          }`}
                        >
                          {badge?.label ?? surat.status}
                        </span>
                      </td>
                    </tr>
                  )
                })
              ) : (
                <tr>
                  <td colSpan={5} className="px-5 py-12 text-center text-slate-400">
                    <Inbox className="w-8 h-8 mx-auto mb-2 text-slate-300" />
                    <p className="font-medium text-slate-600">Belum ada surat di sekat ini.</p>
                    <p className="mt-1 text-xs">
                      Surat yang diarsipkan ke {sekat.kode} akan tampil di sini.
                    </p>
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
