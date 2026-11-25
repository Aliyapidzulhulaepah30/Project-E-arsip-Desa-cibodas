import type { LucideIcon } from 'lucide-react'

/**
 * Kartu judul halaman: navy bergradasi abu, teks putih.
 * Dipakai di semua halaman Modul A supaya judulnya seragam.
 */
export function PageHeader({
  title,
  description,
  breadcrumb,
  action,
  icon: Icon,
}: {
  title: string
  description?: string
  breadcrumb?: { label: string; href: string }
  action?: React.ReactNode
  icon?: LucideIcon
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-brand-900/20 bg-gradient-to-br from-brand-800 via-brand-700 to-slate-500 px-6 py-5 text-white shadow-md shadow-brand-900/10">
      <div className="flex min-w-0 items-center gap-4">
        {Icon && (
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-white/15 bg-white/10 text-sky-200">
            <Icon className="h-6 w-6" />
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