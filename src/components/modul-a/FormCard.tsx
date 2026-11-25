export const inputClass =
  'h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-slate-900 shadow-sm outline-none transition-all placeholder:text-slate-400 hover:border-slate-400 focus:border-brand-500 focus:ring-4 focus:ring-brand-500/15 dark:border-slate-600 dark:bg-slate-800 dark:text-white dark:hover:border-slate-500'

export function FormCard({
  action,
  message,
  children,
}: {
  action: (formData: FormData) => void
  message?: string
  children: React.ReactNode
}) {
  return (
    <form
      action={action}
      className="overflow-hidden rounded-2xl border border-slate-200 bg-gradient-to-br from-slate-100 via-slate-50 to-white shadow-[0_16px_40px_-16px_rgba(15,23,42,0.18)] dark:border-slate-800 dark:from-slate-900 dark:via-slate-900 dark:to-slate-950"
    >
      <div className="h-1.5 w-full bg-gradient-to-r from-brand-800 via-brand-600 to-brand-400" />
      <div className="p-6 sm:p-7">
        {message && (
          <div
            role="alert"
            className="mb-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-400"
          >
            {message}
          </div>
        )}
        {children}
      </div>
    </form>
  )
}
