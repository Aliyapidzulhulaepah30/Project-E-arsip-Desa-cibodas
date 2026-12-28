import { redirect } from 'next/navigation'
import { AlertCircle, DatabaseBackup } from 'lucide-react'
import { createClient } from '@/utils/supabase/server'
import { PageHeader } from '@/components/layout/PageHeader'
import AksesAdminDitolak from '@/components/modul-b/AksesAdminDitolak'
import DaftarBackupTahun from '@/components/modul-b/DaftarBackupTahun'
import {
  ambilRingkasanTahunan,
  formatUkuran,
  type RingkasanTahunan,
} from '@/lib/backup-tahunan-modul-b'

export const dynamic = 'force-dynamic'

export default async function BackupPage() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    redirect('/login')
  }

  const { data: profil, error: galatProfil } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', user.id)
    .maybeSingle()

  if (galatProfil) {
    console.error('Gagal memeriksa peran admin untuk backup:', galatProfil.message)
  }

  if (profil?.role !== 'admin') {
    return <AksesAdminDitolak pesan="Halaman backup data hanya dapat diakses oleh admin." />
  }

  let daftar: RingkasanTahunan[] = []
  let galatMuat: string | null = null

  try {
    daftar = await ambilRingkasanTahunan(supabase)
  } catch (err) {
    console.error('Gagal memuat ringkasan backup tahunan:', err)
    galatMuat = err instanceof Error ? err.message : 'Gagal memuat data backup.'
  }

  const totalSurat = daftar.reduce((jumlah, item) => jumlah + item.jumlahSurat, 0)
  const totalBerkas = daftar.reduce((jumlah, item) => jumlah + item.jumlahBerkas, 0)
  const totalUkuran = daftar.reduce((jumlah, item) => jumlah + item.totalUkuran, 0)

  return (
    <div className="min-h-screen space-y-6 bg-white p-8">
      <PageHeader
        accent="emerald"
        icon={DatabaseBackup}
        title="Backup per Tahun"
        description="Unduh data dan berkas satu tahun, lalu kosongkan berkas tahun lama agar penyimpanan tidak penuh."
      />

      {galatMuat && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>Gagal memuat daftar tahun: {galatMuat}. Coba muat ulang halaman.</span>
        </div>
      )}

      {!galatMuat && daftar.length === 0 && (
        <p className="rounded-xl border border-slate-200 px-5 py-6 text-sm text-slate-500">
          Belum ada data surat. Daftar tahun muncul di sini setelah ada surat tercatat.
        </p>
      )}

      {!galatMuat && daftar.length > 0 && (
        <>
          <p className="text-xs text-slate-500">
            Total {totalSurat} surat, {totalBerkas} berkas, {formatUkuran(totalUkuran)} terpakai.
          </p>

          <DaftarBackupTahun daftar={daftar} />

          <section className="rounded-2xl border border-slate-200 bg-white p-5">
            <h2 className="text-sm font-bold text-slate-800">Cara mengosongkan berkas</h2>
            <ol className="mt-2 list-decimal space-y-1 pl-4 text-xs leading-relaxed text-slate-600">
              <li>Mulai dari tahun paling lama. Klik &quot;Unduh Backup&quot;, lalu tunggu sampai selesai.</li>
              <li>Buka file ZIP untuk memastikan isinya lengkap. Simpan di dua tempat aman.</li>
              <li>
                Setelah file aman, klik &quot;Hapus Berkas&quot;. Data surat dan riwayat tetap ada
                di aplikasi.
              </li>
            </ol>
            <p className="mt-4 text-xs leading-relaxed text-slate-500">
              Isi ZIP: panduan singkat, satu file Excel (daftar surat, daftar berkas, riwayat
              aktivitas tahun itu), dan semua berkas PDF/JPG/PNG di folder{' '}
              <span className="font-mono font-semibold">berkas</span>. Bila berkasnya banyak,
              unduhan bisa lama. Jangan tutup halaman sebelum selesai. Backup berisi data asli,
              jadi simpan di tempat aman. Data pendaftaran Modul A tidak ikut di dalam backup.
            </p>
          </section>
        </>
      )}
    </div>
  )
}
