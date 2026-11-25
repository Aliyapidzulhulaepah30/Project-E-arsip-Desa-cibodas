import type { ArchiveStatus } from '@/types/database'

const GAYA: Record<ArchiveStatus, { label: string; kelas: string }> = {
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

/**
 * Badge status arsip sesuai tabel warna bagian 9 design.md. Dipakai halaman
 * daftar arsip dan bisa dipakai ulang di tabel lain.
 */
export default function StatusArsipBadge({
  status,
  className = '',
}: {
  status: ArchiveStatus
  className?: string
}) {
  const gaya = GAYA[status] ?? {
    label: status,
    kelas: 'bg-slate-50 text-slate-600 border-slate-200',
  }

  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold border ${gaya.kelas} ${className}`}
    >
      {gaya.label}
    </span>
  )
}
