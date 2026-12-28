import Link from 'next/link'
import { AlertCircle, ArrowLeft } from 'lucide-react'
import { PageHeader } from '@/components/layout/PageHeader'

export default function AksesAdminDitolak({ pesan }: { pesan: string }) {
  return (
    <div className="p-8 space-y-6">
      <PageHeader
        accent="emerald"
        icon={AlertCircle}
        title="Akses ditolak"
        description={pesan}
      />

      <div className="rounded-xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-800">
        <p>
          Halaman ini khusus admin. Hubungi admin kelurahan bila Anda membutuhkan akses.
        </p>
        <Link
          href="/modul-b"
          className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-amber-900 underline hover:no-underline"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Kembali ke dashboard
        </Link>
      </div>
    </div>
  )
}
