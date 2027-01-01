'use client'

import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import { AlertTriangle, CheckCircle2, Info, Loader2, X, XCircle, type LucideIcon } from 'lucide-react'

type Tone = 'success' | 'error' | 'info'
type Toast = { id: number; tone: Tone; title: string; message?: string; leaving?: boolean }

export type ConfirmOptions = {
  title: string
  message?: React.ReactNode
  confirmLabel?: string
  cancelLabel?: string
  tone?: 'danger' | 'primary'
  /** Wajib minta alasan (mis. sebelum menghapus data). Minimal 5 karakter. */
  needReason?: boolean
  /** Dijalankan saat tombol konfirmasi ditekan; menerima alasan bila needReason. */
  onConfirm?: (alasan: string) => Promise<void> | void
}

type Ctx = {
  toast: (tone: Tone, title: string, message?: string) => void
  confirm: (opts: ConfirmOptions) => void
}

const FeedbackContext = createContext<Ctx | null>(null)

export function useFeedback(): Ctx {
  const ctx = useContext(FeedbackContext)
  if (!ctx) throw new Error('useFeedback harus dipakai di dalam FeedbackProvider')
  return ctx
}

const TONE: Record<Tone, { icon: LucideIcon; ring: string; iconCls: string; bar: string }> = {
  success: { icon: CheckCircle2, ring: 'border-emerald-200', iconCls: 'bg-emerald-50 text-emerald-600', bar: 'bg-emerald-500' },
  error: { icon: XCircle, ring: 'border-red-200', iconCls: 'bg-red-50 text-red-600', bar: 'bg-red-500' },
  info: { icon: Info, ring: 'border-brand-200', iconCls: 'bg-brand-50 text-brand-700', bar: 'bg-brand-600' },
}

const DURASI: Record<Tone, number> = { success: 4000, info: 4000, error: 7000 }

export function FeedbackProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([])
  const [dialog, setDialog] = useState<ConfirmOptions | null>(null)
  const [busy, setBusy] = useState(false)
  const [reason, setReason] = useState('')
  const nextId = useRef(1)
  const cancelRef = useRef<HTMLButtonElement>(null)

  const toast = useCallback((tone: Tone, title: string, message?: string) => {
    const id = nextId.current++
    setToasts((t) => [...t, { id, tone, title, message }])
  }, [])

  // Animasi keluar dulu, baru dihapus dari daftar
  const tutupToast = useCallback((id: number) => {
    setToasts((t) => t.map((x) => (x.id === id ? { ...x, leaving: true } : x)))
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 220)
  }, [])

  const confirm = useCallback((opts: ConfirmOptions) => {
    setReason('')
    setDialog(opts)
  }, [])

  const tutup = useCallback(() => {
    if (!busy) setDialog(null)
  }, [busy])

  useEffect(() => {
    if (!dialog) return
    cancelRef.current?.focus()
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') tutup()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [dialog, tutup])

  const jalankan = async () => {
    if (!dialog) return
    setBusy(true)
    try {
      await dialog.onConfirm?.(reason.trim())
    } finally {
      setBusy(false)
      setDialog(null)
    }
  }

  const danger = dialog?.tone === 'danger'
  const alasanKurang = !!dialog?.needReason && reason.trim().length < 5

  return (
    <FeedbackContext.Provider value={{ toast, confirm }}>
      {children}

      {/* Toast: muncul dari atas, berhenti menghitung mundur saat disorot, klik untuk menutup */}
      <style>{`
        @keyframes fb-masuk { from { opacity: 0; transform: translateY(-24px) scale(.96) } 60% { transform: translateY(4px) scale(1.01) } to { opacity: 1; transform: none } }
        @keyframes fb-keluar { to { opacity: 0; transform: translateY(-16px) scale(.97) } }
        @keyframes fb-bar { from { transform: scaleX(1) } to { transform: scaleX(0) } }
        @keyframes fb-pop { from { transform: scale(.5); opacity: 0 } to { transform: scale(1); opacity: 1 } }
      `}</style>
      <div className="pointer-events-none fixed inset-x-0 top-4 z-[100] flex flex-col items-center gap-3 px-4">
        {toasts.map((t) => {
          const s = TONE[t.tone]
          const Icon = s.icon
          return (
            <div
              key={t.id}
              role="status"
              onClick={() => tutupToast(t.id)}
              style={{ animation: `${t.leaving ? 'fb-keluar .2s ease-in forwards' : 'fb-masuk .35s cubic-bezier(.2,.8,.2,1)'}` }}
              className={`group pointer-events-auto relative w-full max-w-md cursor-pointer overflow-hidden rounded-2xl border bg-white shadow-2xl shadow-brand-900/20 transition-transform hover:-translate-y-0.5 ${s.ring}`}
            >
              <div className="flex items-start gap-3.5 p-4">
                <span
                  style={{ animation: 'fb-pop .4s .1s cubic-bezier(.2,1.4,.4,1) both' }}
                  className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${s.iconCls}`}
                >
                  <Icon className="h-5 w-5" />
                </span>
                <div className="min-w-0 flex-1 pt-0.5">
                  <p className="text-base font-bold text-slate-900">{t.title}</p>
                  {t.message && <p className="mt-1 break-words text-sm leading-relaxed text-slate-500">{t.message}</p>}
                  <p className="mt-1.5 text-[11px] text-slate-400 opacity-0 transition-opacity group-hover:opacity-100">
                    Klik untuk menutup
                  </p>
                </div>
                <X className="h-4 w-4 shrink-0 text-slate-300 transition-colors group-hover:text-slate-500" />
              </div>
              {/* Bilah hitung mundur; berhenti saat kursor di atas notifikasi */}
              <div className="h-1 w-full bg-slate-100">
                <div
                  className={`h-full origin-left ${s.bar} group-hover:[animation-play-state:paused]`}
                  style={{ animation: `fb-bar ${DURASI[t.tone]}ms linear forwards` }}
                  onAnimationEnd={() => tutupToast(t.id)}
                />
              </div>
            </div>
          )
        })}
      </div>

      {/* Dialog konfirmasi */}
      {dialog && (
        <div
          className="fixed inset-0 z-[110] flex items-center justify-center bg-brand-950/50 p-4 backdrop-blur-[2px]"
          onMouseDown={(e) => e.target === e.currentTarget && tutup()}
        >
          <div role="alertdialog" aria-modal="true" className="w-full max-w-md overflow-hidden rounded-2xl bg-white shadow-2xl">
            <div className="flex gap-4 p-6">
              <span
                className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${
                  danger ? 'bg-red-50 text-red-600' : 'bg-brand-50 text-brand-700'
                }`}
              >
                <AlertTriangle className="h-5 w-5" />
              </span>
              <div className="min-w-0">
                <h3 className="text-lg font-bold leading-snug text-slate-900">{dialog.title}</h3>
                {dialog.message && (
                  <div className="mt-1.5 text-sm leading-relaxed text-slate-500">{dialog.message}</div>
                )}
              </div>
            </div>
            {dialog.needReason && (
              <div className="px-6 pb-4">
                <label htmlFor="fb-alasan-hapus" className="mb-1.5 block text-xs font-semibold text-slate-700">
                  Alasan penghapusan <span className="text-red-600">*</span>
                </label>
                <textarea
                  id="fb-alasan-hapus"
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  rows={3}
                  disabled={busy}
                  placeholder="Contoh: data salah input, duplikat, atau permintaan warga"
                  className="w-full resize-none rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 placeholder:text-slate-400 focus:border-red-400 focus:outline-none focus:ring-2 focus:ring-red-100 disabled:opacity-60"
                />
                <p className={`mt-1 text-[11px] ${alasanKurang ? 'text-red-600' : 'text-slate-400'}`}>
                  Wajib diisi, minimal 5 karakter. Alasan dan nama akun Anda akan tercatat di log hapus.
                </p>
              </div>
            )}
            <div className="flex flex-col-reverse gap-2 border-t border-slate-100 bg-slate-50 px-6 py-4 sm:flex-row sm:justify-end">
              <button
                ref={cancelRef}
                onClick={tutup}
                disabled={busy}
                className="h-10 rounded-xl border border-slate-300 bg-white px-4 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-50"
              >
                {dialog.cancelLabel ?? 'Batal'}
              </button>
              <button
                onClick={jalankan}
                disabled={busy || alasanKurang}
                className={`inline-flex h-10 items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold text-white shadow-sm transition-colors disabled:opacity-70 ${
                  danger ? 'bg-red-600 hover:bg-red-700' : 'bg-brand-700 hover:bg-brand-800'
                }`}
              >
                {busy && <Loader2 className="h-4 w-4 animate-spin" />}
                {dialog.confirmLabel ?? 'Ya, lanjutkan'}
              </button>
            </div>
          </div>
        </div>
      )}
    </FeedbackContext.Provider>
  )
}