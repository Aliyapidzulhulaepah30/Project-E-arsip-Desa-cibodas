import Link from 'next/link'
import { notFound } from 'next/navigation'
import { AlertCircle, ArrowLeft, FilePlus } from 'lucide-react'
import { createClient } from '@/utils/supabase/server'
import { SELECT_ARSIP, petakanBarisArsip } from '@/lib/arsip-queries'
import { labelLokasi } from '@/lib/lokasi'
import FormArsipkan from '@/components/modul-b/FormArsipkan'

function formatTanggal(tanggal: string | null) {
  if (!tanggal) return '-'
  return new Date(tanggal).toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  })
}

export default async function ArsipkanSuratPage({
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
  const sudahDiarsipkan = Boolean(surat.lokasi_id)
  const sudahTerverifikasi = surat.registration_status === 'terverifikasi'
  const bisaDiarsipkan = sudahTerverifikasi && !sudahDiarsipkan

  return (
    <div className="p-8 space-y-6">
      <div className="rounded-2xl border border-emerald-900/20 bg-gradient-to-br from-emerald-800 via-emerald-700 to-slate-600 px-6 py-5 text-white shadow-md shadow-emerald-900/10">
        <Link
          href="/modul-b/arsipkan"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-white/70 hover:text-white transition-colors"
        >
          <ArrowLeft className="w-4 h-4" /> Antrean Arsip
        </Link>

        <h1 className="mt-3 text-2xl font-bold tracking-tight flex items-center gap-2">
          <FilePlus className="w-6 h-6 text-emerald-200" /> Arsipkan Surat
        </h1>
        <p className="text-xs text-white/70 mt-1">
          Pilih sekat tujuan, lalu simpan. Data registrasi surat tidak diubah.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-2 lg:items-start">
        <section className="overflow-hidden rounded-xl border border-slate-200 bg-gradient-to-br from-slate-100 via-slate-50 to-white shadow-[0_16px_40px_-16px_rgba(15,23,42,0.18)]">
          <div className="border-b border-slate-100 px-5 py-4">
            <h2 className="text-sm font-bold text-slate-900">Ringkasan surat</h2>
            <p className="text-xs text-slate-500 mt-0.5">Data dari Modul Registrasi (baca saja).</p>
          </div>

          <dl className="divide-y divide-slate-100 text-xs">
            <div className="flex flex-col gap-1 px-5 py-3 sm:flex-row sm:items-baseline sm:justify-between sm:gap-4">
              <dt className="font-semibold uppercase tracking-wider text-[11px] text-slate-500">
                No. Register
              </dt>
              <dd className="font-mono font-bold text-emerald-700 text-sm">
                {surat.nomor_register || '-'}
              </dd>
            </div>

            <div className="flex flex-col gap-1 px-5 py-3 sm:flex-row sm:items-baseline sm:justify-between sm:gap-4">
              <dt className="font-semibold uppercase tracking-wider text-[11px] text-slate-500">
                Nomor surat
              </dt>
              <dd className="text-slate-800">{surat.nomor || '-'}</dd>
            </div>

            <div className="flex flex-col gap-1 px-5 py-3 sm:flex-row sm:items-baseline sm:justify-between sm:gap-4">
              <dt className="font-semibold uppercase tracking-wider text-[11px] text-slate-500">
                Jenis surat
              </dt>
              <dd className="font-medium text-slate-800">
                {surat.jenis_nama || 'Surat Pelayanan'}
              </dd>
            </div>

            <div className="flex flex-col gap-1 px-5 py-3 sm:flex-row sm:items-baseline sm:justify-between sm:gap-4">
              <dt className="font-semibold uppercase tracking-wider text-[11px] text-slate-500">
                Pemohon
              </dt>
              <dd className="text-right sm:text-left">
                <span className="block font-semibold text-slate-900">
                  {surat.nama_pemohon || '-'}
                </span>
                {surat.nik_pemohon && (
                  <span className="block font-mono text-[11px] text-slate-400">
                    {surat.nik_pemohon}
                  </span>
                )}
              </dd>
            </div>

            <div className="flex flex-col gap-1 px-5 py-3 sm:flex-row sm:items-baseline sm:justify-between sm:gap-4">
              <dt className="font-semibold uppercase tracking-wider text-[11px] text-slate-500">
                Tanggal
              </dt>
              <dd className="text-slate-800">{formatTanggal(surat.tanggal)}</dd>
            </div>
          </dl>
        </section>

        <section className="overflow-hidden rounded-xl border border-slate-200 bg-gradient-to-br from-slate-100 via-slate-50 to-white shadow-[0_16px_40px_-16px_rgba(15,23,42,0.18)]">
          <div className="border-b border-slate-100 px-5 py-4">
            <h2 className="text-sm font-bold text-slate-900">Pilih sekat tujuan</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Map, tahun, dan bulan tempat surat fisik akan disimpan.
            </p>
          </div>

          <div className="p-5">
            {bisaDiarsipkan ? (
              <FormArsipkan documentId={surat.id} />
            ) : (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-800"
              >
                <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
                <div className="space-y-1">
                  {sudahDiarsipkan ? (
                    <>
                      <p className="font-semibold">Surat ini sudah diarsipkan.</p>
                      <p>
                        Lokasi saat ini:{' '}
                        <strong>
                          {surat.lokasi
                            ? `${labelLokasi(surat.lokasi)} (kode ${surat.lokasi.kode})`
                            : 'sekat yang tidak dikenal'}
                        </strong>
                        . Gunakan fitur pindah lokasi bila ingin memindahkannya.
                      </p>
                      {surat.lokasi && (
                        <p>
                          <Link
                            href={`/modul-b/lokasi/${surat.lokasi.id}`}
                            className="font-semibold underline hover:text-amber-900"
                          >
                            Buka detail sekat
                          </Link>
                        </p>
                      )}
                    </>
                  ) : (
                    <>
                      <p className="font-semibold">Surat belum terverifikasi.</p>
                      <p>
                        Lengkapi dan verifikasi surat dulu di Modul Registrasi sebelum
                        diarsipkan.
                      </p>
                    </>
                  )}
                </div>
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  )
}
