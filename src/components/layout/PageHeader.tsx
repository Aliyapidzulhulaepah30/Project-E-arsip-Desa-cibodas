import type { LucideIcon } from 'lucide-react'

export type PageHeaderAccent = 'blue' | 'emerald'

// Warna aksen header: biru untuk Modul A, emerald untuk Modul B.
const AKSEN: Record<PageHeaderAccent, { latar: string; ikon: string }> = {
  blue: {
    latar: 'border-brand-900/20 from-brand-800 via-brand-700 to-slate-500 shadow-brand-900/10',
    ikon: 'text-sky-200',
  },
  emerald: {
    latar: 'border-emerald-900/20 from-emerald-800 via-emerald-700 to-slate-600 shadow-emerald-900/10',
    ikon: 'text-emerald-200',
  },
}

/**
 * Kartu judul halaman: navy/emerald bergradasi, teks putih.
 * Dipakai di semua halaman Modul A (biru) dan Modul B (emerald) supaya
 * judulnya seragam.
 */
export function PageHeader({
  title,
  description,
  breadcrumb,
  action,
  icon: Icon,
  accent = 'blue',
}: {
  title: string
  description?: string
  breadcrumb?: { label: string; href: string }
  action?: React.ReactNode
  icon?: LucideIcon
  accent?: PageHeaderAccent
}) {
  const warna = AKSEN[accent]

  return (
    <div
      className={`flex flex-wrap items-center justify-between gap-4 rounded-2xl border bg-gradient-to-br px-6 py-5 text-white shadow-md ${warna.latar}`}
    >
      <div className="flex min-w-0 items-center gap-4">
        {Icon && (
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-white/15 bg-white/10">
            <Icon className={`h-6 w-6 ${warna.ikon}`} />
          </span>
        )}
        <div className="min-w-0">
          {breadcrumb && (
            <a
              href={breadcrumb.href}
              className="mb-1 inline-flex items-center gap-1 text-xs font-medium text-white/70 transition-colors hover:text-white"
            >
              ← {breadcrumb.label}
            </a>
          )}
          <h1 className="text-xl font-bold tracking-tight text-white sm:text-2xl">{title}</h1>
          {description && <p className="mt-1 text-sm text-white/70">{description}</p>}
        </div>
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  )
}
