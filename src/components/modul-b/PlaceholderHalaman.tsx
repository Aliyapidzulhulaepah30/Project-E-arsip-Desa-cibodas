import type { LucideIcon } from 'lucide-react'

/**
 * Kerangka sementara untuk halaman Modul B yang belum dikerjakan.
 * Gaya mengikuti bagian 9 design.md: judul + ikon emerald, kartu putih.
 */
export default function PlaceholderHalaman({
  judul,
  keterangan,
  ikon: Ikon,
}: {
  judul: string
  keterangan: string
  ikon: LucideIcon
}) {
  return (
    <div className="p-8 space-y-6">
      <div className="flex items-center gap-2.5">
        <Ikon className="w-6 h-6 text-emerald-600" />
        <h1 className="text-2xl font-bold text-slate-900 tracking-tight">{judul}</h1>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl shadow-sm p-8">
        <p className="text-sm font-semibold text-slate-900">Halaman ini segera hadir.</p>
        <p className="mt-1.5 text-sm text-slate-500">{keterangan}</p>
      </div>
    </div>
  )
}
