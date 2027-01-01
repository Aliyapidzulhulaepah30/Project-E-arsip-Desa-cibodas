'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Download, RefreshCw, Trash2 } from 'lucide-react'
import { useFeedback } from '@/components/ui/Feedback'
import { hapusBerkasTahun } from '@/app/modul-b/backup/actions'

export type TahunBackup = {
  tahun: number
  jumlahSurat: number
  jumlahBerkas: number
  totalUkuran: number
}

function formatUkuran(byte: number): string {
  if (byte >= 1024 * 1024 * 1024) return `${(byte / (1024 * 1024 * 1024)).toFixed(2)} GB`
  if (byte >= 1024 * 1024) return `${(byte / (1024 * 1024)).toFixed(1)} MB`
  if (byte >= 1024) return `${Math.ceil(byte / 1024)} KB`
  return `${byte} B`
}

export default function DaftarBackupTahun({ daftar }: { daftar: TahunBackup[] }) {
  const router = useRouter()
  const { toast, confirm } = useFeedback()
  const [sedangHapus, setSedangHapus] = useState<number | null>(null)

  function hapusTahun(item: TahunBackup) {
    confirm({
      title: `Hapus semua berkas tahun ${item.tahun}?`,
      tone: 'danger',
      confirmLabel: `Ya, hapus berkas ${item.tahun}`,
      needReason: true,
      message: (
        <>
          Sebanyak <strong className="text-slate-700">{item.jumlahBerkas} berkas</strong>{' '}
          ({formatUkuran(item.totalUkuran)}) surat tahun {item.tahun} akan dihapus dari
          penyimpanan aplikasi. Data surat dan riwayat tetap ada, tetapi berkasnya tidak bisa
          dibuka lagi.{' '}
          <strong className="text-slate-700">
            Pastikan file backup tahun {item.tahun} sudah diunduh dan tersimpan.
          </strong>
        </>
      ),
      onConfirm: async (alasan) => {
        setSedangHapus(item.tahun)
        try {
          const hasil = await hapusBerkasTahun(item.tahun, alasan)
          if (!hasil.ok) {
            toast('error', 'Gagal menghapus berkas', hasil.pesan)
          } else {
            toast('success', 'Berkas dihapus', hasil.pesan)
            router.refresh()
          }
        } catch (err) {
          console.error('Gagal menghapus berkas tahun:', err)
          toast(
            'error',
            'Gagal menghapus berkas',
            'Terjadi galat tak terduga. Periksa koneksi lalu coba lagi.'
          )
        } finally {
          setSedangHapus(null)
        }
      },
    })
  }

  return (
    <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
      <div className="border-b border-slate-100 px-5 py-4">
        <h2 className="text-sm font-bold text-slate-800">Rekap per tahun</h2>
        <p className="mt-0.5 text-[11px] text-slate-400">
          Urut dari tahun terbaru. Kosongkan mulai dari tahun paling lama.
        </p>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            <tr>
              <th className="px-5 py-3">Tahun</th>
              <th className="px-5 py-3 text-right">Surat</th>
              <th className="px-5 py-3 text-right">Berkas</th>
              <th className="px-5 py-3 text-right">Ukuran</th>
              <th className="px-5 py-3 text-right">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-slate-700">
            {daftar.map((item) => {
              const menghapus = sedangHapus === item.tahun
              const adaBerkas = item.jumlahBerkas > 0

              return (
                <tr key={item.tahun} className="hover:bg-slate-50">
                  <td className="px-5 py-3 font-semibold text-slate-900 tabular-nums">
                    {item.tahun}
                  </td>
                  <td className="px-5 py-3 text-right tabular-nums">{item.jumlahSurat}</td>
                  <td className="px-5 py-3 text-right tabular-nums">{item.jumlahBerkas}</td>
                  <td className="px-5 py-3 text-right tabular-nums text-slate-500">
                    {formatUkuran(item.totalUkuran)}
                  </td>
                  <td className="px-5 py-3">
                    <div className="flex justify-end gap-2">
                      <a
                        href={`/modul-b/backup/export?tahun=${item.tahun}`}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        <Download className="h-3.5 w-3.5" /> Unduh
                      </a>
                      <button
                        type="button"
                        onClick={() => hapusTahun(item)}
                        disabled={!adaBerkas || menghapus}
                        title={
                          adaBerkas
                            ? `Hapus semua berkas tahun ${item.tahun} dari penyimpanan`
                            : 'Tidak ada berkas tersimpan untuk tahun ini.'
                        }
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-50 disabled:cursor-not-allowed disabled:text-slate-400 disabled:hover:bg-white"
                      >
                        {menghapus ? (
                          <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Trash2 className="h-3.5 w-3.5" />
                        )}
                        {menghapus ? 'Menghapus...' : 'Hapus berkas'}
                      </button>
                    </div>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </section>
  )
}
