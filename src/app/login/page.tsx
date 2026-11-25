'use client'

import { useState } from 'react'
import Image from 'next/image'
import { useRouter } from 'next/navigation'
import { createClient } from '@/utils/supabase/client'
import { Lock, Mail, ArrowRight, ShieldCheck, Search, Archive, RefreshCw, Eye, EyeOff, AlertCircle } from 'lucide-react'

export default function LoginPage() {
  const router = useRouter()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setErrorMsg('')

    try {
      const supabase = createClient()

      const { data, error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password: password
      })

      if (error) {
        setErrorMsg('Email atau Kata Sandi salah. Silakan coba lagi.')
        setLoading(false)
        return
      }

      if (data?.session) {
        // Berhasil login, arahkan ke halaman pilihan modul
        router.push('/pilih-modul')
        router.refresh()
      } else {
        setErrorMsg('Gagal memulai sesi login.')
        setLoading(false)
      }
    } catch (err: unknown) {
      console.error('Login Exception:', err)
      setErrorMsg('Terjadi kesalahan koneksi ke server.')
      setLoading(false)
    }
  }

  const inputClass =
    '[color-scheme:light] w-full rounded-xl border border-slate-200 bg-slate-50 py-3 pl-11 pr-4 text-sm text-slate-800 placeholder:text-slate-400 transition-all focus:border-transparent focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600'

  const fitur = [
    { icon: ShieldCheck, judul: 'Aman', ket: 'Data tersimpan baik' },
    { icon: Search, judul: 'Cepat', ket: 'Cari dokumen mudah' },
    { icon: Archive, judul: 'Teratur', ket: 'Arsip terorganisir' },
  ]

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 md:flex-row">
      {/* Panel kiri: identitas desa */}
      <div className="relative flex flex-col justify-between overflow-hidden bg-gradient-to-br from-brand-900 via-brand-800 to-slate-600 p-8 text-white md:w-1/2 md:p-12">
        <div className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-white/5" />
        <div className="pointer-events-none absolute -bottom-32 -left-20 h-80 w-80 rounded-full bg-white/5" />

        <div className="relative flex items-center gap-3.5">
          <Image
            src="/logo.png"
            alt="Logo Kabupaten Bandung Barat"
            width={56}
            height={56}
            priority
            style={{ width: 56, height: 56 }}
            className="shrink-0 object-contain"
          />
          <div>
            <h1 className="text-lg font-bold tracking-wide">E-ARSIP</h1>
            <p className="text-xs text-white/65">Sistem Arsip Kelurahan / Desa Cibodas</p>
          </div>
        </div>

        <div className="relative my-12 max-w-md space-y-4 md:my-0">
          <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-xs font-semibold text-sky-200">
            <span className="h-1.5 w-1.5 rounded-full bg-sky-300" /> Digitalisasi Administrasi
          </span>
          <h2 className="text-3xl font-bold leading-tight md:text-4xl">
            Kelola arsip kelurahan lebih mudah.
          </h2>
          <p className="text-sm leading-relaxed text-white/70">
            Satu sistem untuk menyimpan, mencari, mengelola, dan memverifikasi dokumen administrasi
            kelurahan secara lebih cepat dan terorganisir.
          </p>
        </div>

        <div className="relative grid grid-cols-3 gap-3 border-t border-white/10 pt-6">
          {fitur.map(({ icon: Icon, judul, ket }) => (
            <div key={judul} className="rounded-xl border border-white/10 bg-white/10 p-3.5 backdrop-blur-sm">
              <Icon className="mb-2 h-4 w-4 text-sky-200" />
              <p className="text-xs font-bold text-white">{judul}</p>
              <p className="mt-0.5 text-[11px] text-white/60">{ket}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Panel kanan: formulir masuk */}
      <div className="flex flex-col justify-between p-6 md:w-1/2 md:p-12">
        <div className="mx-auto my-auto w-full max-w-md">
          <div className="rounded-2xl border border-slate-200 bg-white p-7 shadow-xl shadow-brand-900/5 sm:p-9">
            <div className="mb-7">
              <h3 className="text-2xl font-bold tracking-tight text-slate-900">Selamat datang</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-500">
                Masuk menggunakan akun petugas yang telah terdaftar di sistem E-ARSIP.
              </p>
            </div>

            {errorMsg && (
              <div
                role="alert"
                className="mb-5 flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 p-3.5 text-sm text-red-700"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}

            <form onSubmit={handleLogin} className="space-y-5">
              <div>
                <label htmlFor="email" className="mb-1.5 block text-sm font-semibold text-slate-700">
                  Email
                </label>
                <div className="relative">
                  <Mail className="absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    id="email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    autoComplete="username"
                    placeholder="nama@cibodas.com"
                    className={inputClass}
                  />
                </div>
              </div>

              <div>
                <label htmlFor="password" className="mb-1.5 block text-sm font-semibold text-slate-700">
                  Kata Sandi
                </label>
                <div className="relative">
                  <Lock className="absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    id="password"
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    autoComplete="current-password"
                    placeholder="Masukkan kata sandi"
                    className={`${inputClass} pr-12`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-600"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="mt-2 flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-brand-800 to-brand-600 px-4 py-3 text-sm font-semibold text-white shadow-lg shadow-brand-900/20 transition-all hover:from-brand-900 hover:to-brand-700 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-500/30 disabled:opacity-70"
              >
                {loading ? (
                  <>
                    <RefreshCw className="h-4 w-4 animate-spin" />
                    <span>Memeriksa akun...</span>
                  </>
                ) : (
                  <>
                    <span>Masuk ke Sistem</span>
                    <ArrowRight className="h-4 w-4" />
                  </>
                )}
              </button>
            </form>
          </div>
        </div>

        <div className="mt-8 text-center text-xs text-slate-400">Sistem Informasi Arsip • v1.0</div>
      </div>
    </div>
  )
}