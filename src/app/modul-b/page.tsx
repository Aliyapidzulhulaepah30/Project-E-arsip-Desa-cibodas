import { PageHeader } from '@/components/modul-a/PageHeader'
import { LayoutDashboard } from 'lucide-react'

export default function ModulBPage() {
  return (
    <div className="min-h-screen bg-slate-50 p-8">
      <PageHeader
        icon={LayoutDashboard}
        title="Dashboard Modul B"
        description="Pendataan penduduk, verifikasi berkas, dan layanan permohonan warga."
      />
      <div className="mt-6 rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">
        Konten pengelolaan Modul B akan ditempatkan di sini.
      </div>
    </div>
  )
}