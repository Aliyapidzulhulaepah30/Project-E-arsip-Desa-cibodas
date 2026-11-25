import Link from 'next/link'
import { notFound } from 'next/navigation'
import {
  AlertCircle,
  ArrowLeft,
  FileText,
  History,
  Inbox,
  MapPinned,
} from 'lucide-react'
import { createClient } from '@/utils/supabase/server'
import { SELECT_ARSIP, petakanBarisArsip } from '@/lib/arsip-queries'
import { getSkType, registrationStatusLabel } from '@/lib/sk-types'
import type { FieldConfig } from '@/lib/sk-types'
import { labelLokasi, NAMA_BULAN } from '@/lib/lokasi'
import KelolaBerkasArsip from '@/components/modul-b/KelolaBerkasArsip'
import AksiArsip from '@/components/modul-b/AksiArsip'
import type { ItemBerkasDokumen } from '@/components/modul-b/DaftarBerkas'
import type { ArchiveStatus, DocumentLogAction } from '@/types/database'

type BarisLog = {
  id: string
  action: DocumentLogAction
  description: string | null
  performed_by: string | null
  created_at: string
}

const LABEL_AKSI: Record<DocumentLogAction, string> = {
  tambah: 'Registrasi',
  ubah: 'Perubahan',
  pindah: 'Pindah',
  pinjam: 'Pinjam',
  kembali: 'Kembali',
  arsip: 'Diarsipkan',
}

const BADGE_STATUS: Record<
  ArchiveStatus,
  { label: string; kelas: string }
> = {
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
    month: 'long',
    year: 'numeric',
  })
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

function formatNilai(nilai: unknown, field: FieldConfig) {
  if (nilai === null || nilai === undefined || String(nilai).trim() === '') return '-'
  if (field.type === 'date') return formatTanggal(String(nilai))
  return String(nilai)
}

export default async function DetailArsipPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  const supabase = await createClient()

  const { data, error } = await supabase
    .from('documents')
    .select(SELECT_ARSIP)
    .eq('id', id)
    .maybeSingle()

  if (error) throw error
  if (!data) notFound()

  const surat = petakanBarisArsip(data as unknown as Record<string, unknown>)

  // Data registrasi lengkap dari tabel detail sesuai jenis surat.
  const tipe = surat.jenis_kode ? getSkType(surat.jenis_kode) : undefined
  const fieldDetail = tipe?.fields.filter((field) => field.table === 'detail') ?? []
  let dataDetail: Record<string, unknown> | null = null

  if (tipe) {
    const { data: barisDetail, error: galatDetail } = await supabase
      .from(tipe.detailTable)
      .select('*')
      .eq('document_id', surat.id)
      .maybeSingle()

    if (galatDetail) {
      console.error('Gagal mengambil data registrasi:', galatDetail.message)
    }

    dataDetail = barisDetail as unknown as Record<string, unknown> | null
  }

  // Cek apakah pengguna saat ini adalah admin
  const {
    data: { user },
  } = await supabase.auth.getUser()

  let isAdmin = false
  if (user) {
    const { data: profil } = await supabase
      .from('profiles')
      .select('role')
      .eq('id', user.id)
      .maybeSingle()
    isAdmin = profil?.role === 'admin'
  }

  // Ambil daftar berkas digital milik surat ini
  const { data: dataBerkas, error: galatBerkas } = await supabase
    .from('document_files')
    .select('id, document_id, storage_path, file_name, mime_type, size_bytes, is_primary, uploaded_by, created_at')
    .eq('document_id', surat.id)
    .order('is_primary', { ascending: false })
    .order('created_at', { ascending: false })

  if (galatBerkas) {
    console.error('Gagal mengambil daftar berkas:', galatBerkas.message)
  }

  const rawBerkas = dataBerkas ?? []

  // Ambil riwayat aktivitas surat, terbaru lebih dulu.
  const { data: dataLog, error: galatLog } = await supabase
    .from('document_logs')
    .select('id, action, description, performed_by, created_at')
    .eq('document_id', surat.id)
    .order('created_at', { ascending: false })
    .limit(100)

  if (galatLog) {
    console.error('Gagal mengambil riwayat aktivitas:', galatLog.message)
  }

  const daftarLog = (dataLog ?? []) as unknown as BarisLog[]

  // Ambil nama pelaku/pengunggah dari profiles sekaligus.
  const pelakuIds = Array.from(
    new Set(
      [
        ...rawBerkas.map((berkas) => berkas.uploaded_by),
        ...daftarLog.map((log) => log.performed_by),
      ].filter((uid): uid is string => Boolean(uid))
    )
  )

  let namaPelakuMap = new Map<string, string>()
  if (pelakuIds.length > 0) {
    const { data: dataProfiles } = await supabase
      .from('profiles')
      .select('id, full_name, email')
      .in('id', pelakuIds)

    if (dataProfiles) {
      namaPelakuMap = new Map(
        dataProfiles.map((profil) => [
          profil.id,
          profil.full_name || profil.email || 'Staf',
        ])
      )
    }
  }

  // Buat signed URL 10 menit (600 detik) untuk setiap berkas
  const berkasItems: ItemBerkasDokumen[] = await Promise.all(
    rawBerkas.map(async (item) => {
      const [lihatRes, unduhRes] = await Promise.all([
        supabase.storage.from('arsip-dokumen').createSignedUrl(item.storage_path, 600),
        supabase.storage.from('arsip-dokumen').createSignedUrl(item.storage_path, 600, {
          download: item.file_name,
        }),
      ])

      const penunggah = item.uploaded_by
        ? namaPelakuMap.get(item.uploaded_by) ?? 'Staf'
        : 'Staf'

      return {
        id: item.id,
        document_id: item.document_id,
        storage_path: item.storage_path,
        file_name: item.file_name,
        mime_type: item.mime_type,
        size_bytes: item.size_bytes,
        is_primary: item.is_primary,
        uploaded_by: item.uploaded_by,
        penunggah,
        created_at: item.created_at,
        urlLihat: lihatRes.data?.signedUrl ?? null,
        urlUnduh: unduhRes.data?.signedUrl ?? null,
      }
    })
  )

  const badgeStatus = BADGE_STATUS[surat.status]

  return (
    <div className="p-8 space-y-6">
      <div className="rounded-2xl border border-emerald-900/20 bg-gradient-to-br from-emerald-800 via-emerald-700 to-slate-600 px-6 py-5 text-white shadow-md shadow-emerald-900/10">
        <Link
          href="/modul-b/arsip"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-white/70 hover:text-white transition-colors"
        >
          <ArrowLeft className="w-4 h-4" /> Daftar Arsip
        </Link>

        <div className="mt-3 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight flex flex-wrap items-center gap-2">
              <FileText className="w-6 h-6 text-emerald-200" /> Detail Arsip
              <span
                className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold border ${badgeStatus.kelas}`}
              >
                {badgeStatus.label}
              </span>
            </h1>

            <p className="text-xs text-white/70 mt-1">
              No. Register{' '}
              <span className="font-mono font-bold text-emerald-200">
                {surat.nomor_register || '-'}
              </span>
              {surat.jenis_nama && <> · {surat.jenis_nama}</>}
              {surat.nama_pemohon && <> · {surat.nama_pemohon}</>}
            </p>
          </div>

          <AksiArsip
            documentId={surat.id}
            nomorRegister={surat.nomor_register}
            lokasiSaatIni={surat.lokasi}
            status={surat.status}
          />
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-3 lg:items-start">
        <section className="overflow-hidden rounded-xl border border-slate-200 bg-gradient-to-br from-slate-100 via-slate-50 to-white shadow-[0_16px_40px_-16px_rgba(15,23,42,0.18)] lg:col-span-2">
          <div className="border-b border-slate-100 px-5 py-4">
            <h2 className="text-sm font-bold text-slate-900">Data registrasi</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Data dari Modul Registrasi (baca saja).
            </p>
          </div>

          <dl className="grid gap-x-6 gap-y-3 px-5 py-4 text-xs sm:grid-cols-2">
            <div className="space-y-0.5">
              <dt className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                No. Register
              </dt>
              <dd className="font-mono font-bold text-emerald-700 text-sm">
                {surat.nomor_register || '-'}
              </dd>
            </div>

            <div className="space-y-0.5">
              <dt className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Nomor surat
              </dt>
              <dd className="text-slate-800">{surat.nomor || '-'}</dd>
            </div>

            <div className="space-y-0.5">
              <dt className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Jenis surat
              </dt>
              <dd className="font-medium text-slate-800">
                {surat.jenis_nama || 'Surat Pelayanan'}
              </dd>
            </div>

            <div className="space-y-0.5">
              <dt className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Tanggal
              </dt>
              <dd className="text-slate-800">{formatTanggal(surat.tanggal)}</dd>
            </div>

            <div className="space-y-0.5">
              <dt className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Status registrasi
              </dt>
              <dd className="text-slate-800">
                {registrationStatusLabel[surat.registration_status] ?? surat.registration_status}
              </dd>
            </div>

            {fieldDetail.map((field) => (
              <div key={field.name} className="space-y-0.5">
                <dt className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  {field.label}
                </dt>
                <dd className="whitespace-pre-line text-slate-800">
                  {formatNilai(dataDetail?.[field.name], field)}
                </dd>
              </div>
            ))}
          </dl>
        </section>

        <section className="overflow-hidden rounded-xl border border-slate-200 bg-gradient-to-br from-slate-100 via-slate-50 to-white shadow-[0_16px_40px_-16px_rgba(15,23,42,0.18)]">
          <div className="border-b border-slate-100 px-5 py-4">
            <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <MapPinned className="w-4 h-4 text-emerald-600" /> Lokasi arsip
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Posisi fisik surat di map dan lemari.
            </p>
          </div>

          <div className="p-5 space-y-4">
            {surat.lokasi ? (
              <>
                <dl className="grid grid-cols-2 gap-3 text-xs">
                  <div className="space-y-0.5">
                    <dt className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                      Map
                    </dt>
                    <dd className="font-medium text-slate-800">
                      {surat.lokasi.jenis_map === 'masuk' ? 'Surat Masuk' : 'Surat Keluar'}
                    </dd>
                  </div>
                  <div className="space-y-0.5">
                    <dt className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                      Bulan
                    </dt>
                    <dd className="text-slate-800">
                      {NAMA_BULAN[surat.lokasi.bulan - 1] ?? surat.lokasi.bulan}
                    </dd>
                  </div>
                  <div className="space-y-0.5">
                    <dt className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                      Tahun
                    </dt>
                    <dd className="text-slate-800">{surat.lokasi.tahun}</dd>
                  </div>
                  <div className="space-y-0.5">
                    <dt className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                      Lemari
                    </dt>
                    <dd className="text-slate-800">{surat.lokasi.lemari || '-'}</dd>
                  </div>
                </dl>

                <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2.5">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-emerald-700">
                    {labelLokasi(surat.lokasi)}
                  </p>
                  <p className="mt-0.5 font-mono text-sm font-bold text-emerald-800">
                    {surat.lokasi.kode}
                  </p>
                </div>

                <Link
                  href={`/modul-b/lokasi/${surat.lokasi.id}`}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 hover:text-emerald-800"
                >
                  Buka detail sekat
                </Link>
              </>
            ) : (
              <div className="space-y-2 text-xs text-slate-500">
                <p className="font-medium text-slate-700">Surat belum diarsipkan.</p>
                <p>Surat ini belum ditempatkan di map/sekat.</p>
                {surat.registration_status === 'terverifikasi' && (
                  <Link
                    href={`/modul-b/arsipkan/${surat.id}`}
                    className="inline-flex items-center gap-1.5 font-semibold text-emerald-700 hover:text-emerald-800"
                  >
                    Arsipkan sekarang
                  </Link>
                )}
              </div>
            )}
          </div>
        </section>
      </div>

      <section className="overflow-hidden rounded-xl border border-slate-200 bg-gradient-to-br from-slate-100 via-slate-50 to-white shadow-[0_16px_40px_-16px_rgba(15,23,42,0.18)]">
        <div className="border-b border-slate-100 px-5 py-4 flex items-center justify-between">
          <div>
            <h2 className="text-sm font-bold text-slate-900">Berkas digital</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Berkas hasil scan dokumen fisik yang tersimpan di penyimpanan privat.
            </p>
          </div>
          <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-slate-100 text-slate-700">
            {berkasItems.length} Berkas
          </span>
        </div>

        <div className="p-5">
          <KelolaBerkasArsip documentId={surat.id} berkas={berkasItems} isAdmin={isAdmin} />
        </div>
      </section>

      <section className="overflow-hidden rounded-xl border border-slate-200 bg-gradient-to-br from-slate-100 via-slate-50 to-white shadow-[0_16px_40px_-16px_rgba(15,23,42,0.18)]">
        <div className="border-b border-slate-100 px-5 py-4 flex items-center justify-between">
          <div>
            <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <History className="w-4 h-4 text-emerald-600" /> Riwayat aktivitas
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Perubahan status dan lokasi surat, terbaru lebih dulu.
            </p>
          </div>
          <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-slate-100 text-slate-700">
            {daftarLog.length} Catatan
          </span>
        </div>

        {daftarLog.length > 0 ? (
          <ul className="divide-y divide-slate-100 text-xs">
            {daftarLog.map((log) => (
              <li key={log.id} className="flex flex-col gap-1 px-5 py-3 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center rounded-full border border-slate-200 bg-slate-50 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                      {LABEL_AKSI[log.action] ?? log.action}
                    </span>
                    <span className="text-slate-700">{log.description || '-'}</span>
                  </div>
                  <p className="text-[11px] text-slate-400">
                    Oleh{' '}
                    {log.performed_by
                      ? namaPelakuMap.get(log.performed_by) ?? 'Staf'
                      : 'Sistem'}
                  </p>
                </div>
                <time
                  dateTime={log.created_at}
                  className="shrink-0 text-[11px] text-slate-400"
                >
                  {formatWaktu(log.created_at)}
                </time>
              </li>
            ))}
          </ul>
        ) : (
          <div className="px-5 py-10 text-center text-slate-400">
            <Inbox className="w-8 h-8 mx-auto mb-2 text-slate-300" />
            <p className="font-medium text-slate-600">Belum ada riwayat aktivitas.</p>
            <p className="mt-1 text-xs">
              Aktivitas arsip, pindah, pinjam, dan kembali akan tampil di sini.
            </p>
          </div>
        )}
      </section>

      {galatBerkas && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
          <span>Sebagian berkas gagal dimuat. Periksa koneksi lalu muat ulang halaman.</span>
        </div>
      )}
    </div>
  )
}
