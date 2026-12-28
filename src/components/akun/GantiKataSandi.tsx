'use client'

import { useState, useTransition } from 'react'
import { AlertCircle, CheckCircle2, KeyRound, RefreshCw } from 'lucide-react'
import { ubahKataSandi } from '@/app/modul-a/akun/actions'

type Pesan = { ok: boolean; teks: string }

const kelasInput =
  'w-full px-3 py-2.5 bg-white border border-slate-200 rounded-lg text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-brand-600'

export default function GantiKataSandi() {
  const [sandiSaatIni, setSandiSaatIni] = useState('')
  const [sandiBaru, setSandiBaru] = useState('')
  const [konfirmasi, setKonfirmasi] = useState('')
  const [galat, setGalat] = useState<string | null>(null)
  const [pesan, setPesan] = useState<Pesan | null>(null)
  const [pending, mulai] = useTransition()

  function simpan(e: React.FormEvent) {
    e.preventDefault()
    if (pending) return

    setGalat(null)
    setPesan(null)

    if (!sandiSaatIni) {
      setGalat('Masukkan kata sandi saat ini.')
      return
    }
    if (sandiBaru.length < 8) {
      setGalat('Kata sandi baru minimal 8 karakter.')
      return
    }
    if (sandiBaru !== konfirmasi) {
      setGalat('Konfirmasi kata sandi tidak sama.')
      return
    }

    mulai(async () => {
      try {
        const hasil = await ubahKataSandi({ sandiSaatIni, sandiBaru, konfirmasi })
        if (!hasil.ok) {
          setGalat(hasil.pesan)
          return
        }
        setSandiSaatIni('')
        setSandiBaru('')
        setKonfirmasi('')
        setPesan({ ok: true, teks: hasil.pesan })
      } catch (err) {
        console.error('Gagal mengubah kata sandi:', err)
        setGalat('Gagal menghubungi server. Periksa koneksi lalu coba lagi.')
      }
    })
  }

  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div className="border-b border-slate-100 px-6 py-4">
        <h2 className="text-sm font-bold text-slate-900">Ganti Kata Sandi</h2>
        <p className="mt-0.5 text-xs text-slate-500">
          Ubah kata sandi akun Anda sendiri. Minimal 8 karakter.
        </p>
      </div>

      <form onSubmit={simpan} className="space-y-4 p-6">
        <div>
          <label
            htmlFor="sandi-saat-ini"
            className="mb-1.5 block text-xs font-semibold text-slate-700"
          >
            Kata sandi saat ini
          </label>
          <input
            id="sandi-saat-ini"
            type="password"
            value={sandiSaatIni}
            onChange={(e) => setSandiSaatIni(e.target.value)}
            required
            maxLength={72}
            disabled={pending}
            autoComplete="current-password"
            placeholder="Masukkan kata sandi saat ini"
            className={kelasInput}
          />
        </div>

        <div>
          <label
            htmlFor="sandi-baru-sendiri"
            className="mb-1.5 block text-xs font-semibold text-slate-700"
          >
            Kata sandi baru
          </label>
          <input
            id="sandi-baru-sendiri"
            type="password"
            value={sandiBaru}
            onChange={(e) => setSandiBaru(e.target.value)}
            required
            minLength={8}
            maxLength={72}
            disabled={pending}
            autoComplete="new-password"
            placeholder="Minimal 8 karakter"
            className={kelasInput}
          />
        </div>

        <div>
          <label
            htmlFor="konfirmasi-sandi-sendiri"
            className="mb-1.5 block text-xs font-semibold text-slate-700"
          >
            Konfirmasi kata sandi baru
          </label>
          <input
            id="konfirmasi-sandi-sendiri"
            type="password"
            value={konfirmasi}
            onChange={(e) => setKonfirmasi(e.target.value)}
            required
            minLength={8}
            maxLength={72}
            disabled={pending}
            autoComplete="new-password"
            placeholder="Ulangi kata sandi baru"
            className={kelasInput}
          />
        </div>

        {galat && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-xs text-red-700"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{galat}</span>
          </div>
        )}

        {pesan && (
          <div
            role="status"
            className="flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-xs text-emerald-700"
          >
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{pesan.teks}</span>
          </div>
        )}

        <div className="flex justify-end border-t border-slate-100 pt-4">
          <button
            type="submit"
            disabled={pending}
            className="inline-flex items-center gap-2 rounded-lg bg-brand-700 px-4 py-2.5 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-brand-800 disabled:cursor-not-allowed disabled:opacity-70"
          >
            {pending ? (
              <RefreshCw className="h-4 w-4 animate-spin" />
            ) : (
              <KeyRound className="h-4 w-4" />
            )}
            {pending ? 'Menyimpan...' : 'Simpan kata sandi'}
          </button>
        </div>
      </form>
    </div>
  )
}
