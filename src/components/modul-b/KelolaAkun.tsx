'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import {
  AlertCircle,
  CheckCircle2,
  KeyRound,
  Pencil,
  RefreshCw,
  ShieldCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-react'
import { PageHeader } from '@/components/layout/PageHeader'
import {
  resetKataSandi,
  tambahStaf,
  ubahNama,
  ubahPeran,
  type PeranAkun,
} from '@/app/modul-b/kelola-akun/actions'

export type ProfilAkun = {
  id: string
  email: string | null
  full_name: string | null
  role: string
  created_at: string
}

type Pesan = { ok: boolean; teks: string }

const kelasInput =
  'w-full px-3 py-2.5 bg-white border border-slate-200 rounded-lg text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-600'

function labelPeran(role: string) {
  return role === 'admin' ? 'Admin' : 'Staf'
}

function inisial(profil: ProfilAkun) {
  const sumber = (profil.full_name || profil.email || '?').trim()
  return sumber.substring(0, 2).toUpperCase() || '?'
}

function formatTanggal(waktu: string) {
  if (!waktu) return '-'
  return new Date(waktu).toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  })
}

export default function KelolaAkun({
  daftarProfil,
  currentUserId,
  serviceRoleTersedia,
}: {
  daftarProfil: ProfilAkun[]
  currentUserId: string
  serviceRoleTersedia: boolean
}) {
  const router = useRouter()

  const [pesanHalaman, setPesanHalaman] = useState<Pesan | null>(null)

  // Form tambah staf
  const [formTerbuka, setFormTerbuka] = useState(false)
  const [nama, setNama] = useState('')
  const [email, setEmail] = useState('')
  const [sandi, setSandi] = useState('')
  const [konfirmasiSandi, setKonfirmasiSandi] = useState('')
  const [peran, setPeran] = useState<PeranAkun>('staf')
  const [galatForm, setGalatForm] = useState<string | null>(null)
  const [pendingTambah, mulaiTambah] = useTransition()

  // Ubah peran
  const [pendingPeranId, setPendingPeranId] = useState<string | null>(null)
  const [, mulaiUbahPeran] = useTransition()

  // Ubah nama
  const [namaTarget, setNamaTarget] = useState<ProfilAkun | null>(null)
  const [namaBaru, setNamaBaru] = useState('')
  const [galatNama, setGalatNama] = useState<string | null>(null)
  const [pendingNama, mulaiNama] = useTransition()

  // Reset kata sandi
  const [resetTarget, setResetTarget] = useState<ProfilAkun | null>(null)
  const [sandiBaru, setSandiBaru] = useState('')
  const [konfirmasiBaru, setKonfirmasiBaru] = useState('')
  const [galatReset, setGalatReset] = useState<string | null>(null)
  const [pendingReset, mulaiReset] = useTransition()

  const totalAdmin = daftarProfil.filter((profil) => profil.role === 'admin').length
  const totalStaf = daftarProfil.length - totalAdmin

  function bukaFormTambah() {
    setNama('')
    setEmail('')
    setSandi('')
    setKonfirmasiSandi('')
    setPeran('staf')
    setGalatForm(null)
    setFormTerbuka(true)
  }

  function tutupFormTambah() {
    if (pendingTambah) return
    setFormTerbuka(false)
    setGalatForm(null)
  }

  function simpanStaf(e: React.FormEvent) {
    e.preventDefault()
    if (pendingTambah) return

    setGalatForm(null)
    if (sandi.length < 8) {
      setGalatForm('Kata sandi minimal 8 karakter.')
      return
    }
    if (sandi !== konfirmasiSandi) {
      setGalatForm('Konfirmasi kata sandi tidak sama.')
      return
    }

    mulaiTambah(async () => {
      try {
        const hasil = await tambahStaf({ nama, email, kataSandi: sandi, peran })
        if (!hasil.ok) {
          setGalatForm(hasil.pesan)
          return
        }
        setFormTerbuka(false)
        setNama('')
        setEmail('')
        setSandi('')
        setKonfirmasiSandi('')
        setPeran('staf')
        setPesanHalaman({ ok: true, teks: hasil.pesan })
        router.refresh()
      } catch (err) {
        console.error('Gagal menambah akun staf:', err)
        setGalatForm('Gagal menghubungi server. Periksa koneksi lalu coba lagi.')
      }
    })
  }

  function gantiPeran(targetId: string, peranBaru: PeranAkun) {
    if (pendingPeranId) return
    setPesanHalaman(null)
    setPendingPeranId(targetId)

    mulaiUbahPeran(async () => {
      try {
        const hasil = await ubahPeran(targetId, peranBaru)
        setPesanHalaman({ ok: hasil.ok, teks: hasil.pesan })
        if (hasil.ok) router.refresh()
      } catch (err) {
        console.error('Gagal mengubah peran akun:', err)
        setPesanHalaman({
          ok: false,
          teks: 'Gagal menghubungi server. Periksa koneksi lalu coba lagi.',
        })
      } finally {
        setPendingPeranId(null)
      }
    })
  }

  function bukaUbahNama(profil: ProfilAkun) {
    setNamaTarget(profil)
    setNamaBaru(profil.full_name ?? '')
    setGalatNama(null)
  }

  function tutupUbahNama() {
    if (pendingNama) return
    setNamaTarget(null)
    setGalatNama(null)
  }

  function simpanNama(e: React.FormEvent) {
    e.preventDefault()
    if (pendingNama || !namaTarget) return

    setGalatNama(null)
    const nama = namaBaru.trim()
    if (nama.length < 2) {
      setGalatNama('Nama lengkap minimal 2 karakter.')
      return
    }

    const target = namaTarget
    mulaiNama(async () => {
      try {
        const hasil = await ubahNama(target.id, nama)
        if (!hasil.ok) {
          setGalatNama(hasil.pesan)
          return
        }
        setNamaTarget(null)
        setNamaBaru('')
        setPesanHalaman({ ok: true, teks: hasil.pesan })
        router.refresh()
      } catch (err) {
        console.error('Gagal mengubah nama akun:', err)
        setGalatNama('Gagal menghubungi server. Periksa koneksi lalu coba lagi.')
      }
    })
  }

  function bukaReset(profil: ProfilAkun) {
    setResetTarget(profil)
    setSandiBaru('')
    setKonfirmasiBaru('')
    setGalatReset(null)
  }

  function tutupReset() {
    if (pendingReset) return
    setResetTarget(null)
    setGalatReset(null)
  }

  function simpanReset(e: React.FormEvent) {
    e.preventDefault()
    if (pendingReset || !resetTarget) return

    setGalatReset(null)
    if (sandiBaru.length < 8) {
      setGalatReset('Kata sandi baru minimal 8 karakter.')
      return
    }
    if (sandiBaru !== konfirmasiBaru) {
      setGalatReset('Konfirmasi kata sandi tidak sama.')
      return
    }

    const target = resetTarget
    mulaiReset(async () => {
      try {
        const hasil = await resetKataSandi(target.id, sandiBaru)
        if (!hasil.ok) {
          setGalatReset(hasil.pesan)
          return
        }
        setResetTarget(null)
        setSandiBaru('')
        setKonfirmasiBaru('')
        setPesanHalaman({ ok: true, teks: hasil.pesan })
      } catch (err) {
        console.error('Gagal mengatur ulang kata sandi:', err)
        setGalatReset('Gagal menghubungi server. Periksa koneksi lalu coba lagi.')
      }
    })
  }

  const kartu = [
    {
      judul: 'Total akun',
      nilai: String(daftarProfil.length),
      keterangan: 'Akun di tabel profiles',
      ikon: Users,
    },
    {
      judul: 'Admin',
      nilai: String(totalAdmin),
      keterangan: 'Dapat mengelola akun & backup',
      ikon: ShieldCheck,
    },
    {
      judul: 'Staf',
      nilai: String(totalStaf),
      keterangan: 'Akses operasional arsip',
      ikon: UserPlus,
    },
  ]

  return (
    <div className="p-8 space-y-6">
      <PageHeader
        accent="emerald"
        icon={Users}
        title="Kelola Akun"
        description="Tambah akun staf, atur peran, dan atur ulang kata sandi. Hanya admin yang dapat mengakses halaman ini."
        action={
          <button
            type="button"
            onClick={bukaFormTambah}
            disabled={!serviceRoleTersedia || pendingTambah}
            title={
              serviceRoleTersedia
                ? 'Tambah akun staf baru'
                : 'Butuh SUPABASE_SERVICE_ROLE_KEY di server'
            }
            className="inline-flex items-center gap-2 rounded-lg bg-white px-4 py-2.5 text-xs font-semibold text-emerald-800 shadow-sm transition-all hover:bg-emerald-50 disabled:cursor-not-allowed disabled:opacity-60"
          >
            <UserPlus className="h-4 w-4" /> Tambah Staf
          </button>
        }
      />

      {pesanHalaman && (
        <div
          role={pesanHalaman.ok ? 'status' : 'alert'}
          className={`flex items-start gap-2 rounded-xl border px-4 py-3 text-sm ${
            pesanHalaman.ok
              ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
              : 'border-red-200 bg-red-50 text-red-700'
          }`}
        >
          {pesanHalaman.ok ? (
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
          ) : (
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          )}
          <span>{pesanHalaman.teks}</span>
        </div>
      )}

      {!serviceRoleTersedia && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <div className="space-y-1">
            <p className="font-semibold">Fitur tambah akun dan reset kata sandi belum aktif.</p>
            <p className="text-xs leading-relaxed">
              Tambahkan variabel lingkungan <span className="font-mono font-semibold">SUPABASE_SERVICE_ROLE_KEY</span>{' '}
              di file <span className="font-mono font-semibold">.env.local</span> (kunci dari
              Supabase Dashboard → Project Settings → API), lalu restart server. Kunci ini hanya
              untuk server dan jangan pernah memakai prefix{' '}
              <span className="font-mono font-semibold">NEXT_PUBLIC_</span>.
            </p>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        {kartu.map((item) => {
          const Ikon = item.ikon
          return (
            <div
              key={item.judul}
              className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-500">{item.judul}</span>
                <span className="rounded-lg bg-emerald-50 p-2 text-emerald-600">
                  <Ikon className="h-4 w-4" />
                </span>
              </div>
              <p className="mt-3 text-2xl font-extrabold tracking-tight text-slate-900">
                {item.nilai}
              </p>
              <p className="mt-1 text-[11px] text-slate-400">{item.keterangan}</p>
            </div>
          )
        })}
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <div>
            <h2 className="text-sm font-bold text-slate-900">Daftar Akun</h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Akun yang dapat login ke Modul A dan Modul B.
            </p>
          </div>
          <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700">
            {daftarProfil.length} akun
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-5 py-3.5">Pengguna</th>
                <th className="px-5 py-3.5">Peran</th>
                <th className="px-5 py-3.5">Dibuat</th>
                <th className="px-5 py-3.5 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              {daftarProfil.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-5 py-10 text-center text-slate-400">
                    Belum ada data akun di tabel profiles.
                  </td>
                </tr>
              ) : (
                daftarProfil.map((profil) => {
                  const milikSendiri = profil.id === currentUserId
                  const peranSaatIni: PeranAkun = profil.role === 'admin' ? 'admin' : 'staf'
                  const sedangUbahPeran = pendingPeranId === profil.id

                  return (
                    <tr key={profil.id} className="transition-colors hover:bg-slate-50">
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-3">
                          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-slate-800 text-[11px] font-bold text-emerald-300">
                            {inisial(profil)}
                          </div>
                          <div className="min-w-0">
                            <p className="truncate font-semibold text-slate-900">
                              {profil.full_name || 'Tanpa nama'}
                              {milikSendiri && (
                                <span className="ml-2 inline-flex items-center rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                                  Akun Anda
                                </span>
                              )}
                            </p>
                            <p className="truncate text-[11px] text-slate-500">
                              {profil.email || '-'}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-5 py-3.5">
                        {milikSendiri ? (
                          <span
                            className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                              peranSaatIni === 'admin'
                                ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                                : 'border-slate-200 bg-slate-50 text-slate-600'
                            }`}
                          >
                            {labelPeran(peranSaatIni)}
                          </span>
                        ) : (
                          <div className="flex items-center gap-2">
                            <select
                              aria-label={`Peran ${profil.email || profil.id}`}
                              value={peranSaatIni}
                              onChange={(e) =>
                                gantiPeran(
                                  profil.id,
                                  e.target.value === 'admin' ? 'admin' : 'staf'
                                )
                              }
                              disabled={Boolean(pendingPeranId)}
                              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-600 disabled:cursor-not-allowed disabled:opacity-60"
                            >
                              <option value="staf">Staf</option>
                              <option value="admin">Admin</option>
                            </select>
                            {sedangUbahPeran && (
                              <RefreshCw className="h-3.5 w-3.5 animate-spin text-emerald-600" />
                            )}
                          </div>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-5 py-3.5 text-slate-500">
                        {formatTanggal(profil.created_at)}
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => bukaUbahNama(profil)}
                            disabled={pendingNama}
                            title="Ubah nama lengkap akun"
                            className="inline-flex items-center gap-1 rounded-md px-2.5 py-1 font-medium text-slate-500 transition-colors hover:bg-emerald-50 hover:text-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
                          >
                            <Pencil className="h-3.5 w-3.5" /> Ubah nama
                          </button>
                          <button
                            type="button"
                            onClick={() => bukaReset(profil)}
                            disabled={!serviceRoleTersedia || pendingReset}
                            title={
                              serviceRoleTersedia
                                ? 'Atur ulang kata sandi akun'
                                : 'Butuh SUPABASE_SERVICE_ROLE_KEY di server'
                            }
                            className="inline-flex items-center gap-1 rounded-md px-2.5 py-1 font-medium text-slate-500 transition-colors hover:bg-emerald-50 hover:text-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
                          >
                            <KeyRound className="h-3.5 w-3.5" /> Reset sandi
                          </button>
                        </div>
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Dialog tambah staf */}
      {formTerbuka && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="judul-tambah-staf"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4"
        >
          <div className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-xl border border-slate-200 bg-white shadow-xl">
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 p-5">
              <div>
                <h2 id="judul-tambah-staf" className="text-base font-bold text-slate-900">
                  Tambah Akun Staf
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  Akun langsung aktif dan dapat dipakai login.
                </p>
              </div>
              <button
                type="button"
                onClick={tutupFormTambah}
                disabled={pendingTambah}
                aria-label="Tutup"
                className="rounded p-1 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 disabled:cursor-not-allowed"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={simpanStaf} className="space-y-4 p-5">
              <div>
                <label htmlFor="nama-staf" className="mb-1.5 block text-xs font-semibold text-slate-700">
                  Nama lengkap
                </label>
                <input
                  id="nama-staf"
                  type="text"
                  value={nama}
                  onChange={(e) => setNama(e.target.value)}
                  required
                  minLength={2}
                  maxLength={100}
                  disabled={pendingTambah}
                  autoComplete="off"
                  placeholder="Contoh: Siti Aminah"
                  className={kelasInput}
                />
              </div>

              <div>
                <label htmlFor="email-staf" className="mb-1.5 block text-xs font-semibold text-slate-700">
                  Email
                </label>
                <input
                  id="email-staf"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  disabled={pendingTambah}
                  autoComplete="off"
                  placeholder="nama@cibodas.desa.id"
                  className={kelasInput}
                />
              </div>

              <div>
                <label htmlFor="sandi-staf" className="mb-1.5 block text-xs font-semibold text-slate-700">
                  Kata sandi
                </label>
                <input
                  id="sandi-staf"
                  type="password"
                  value={sandi}
                  onChange={(e) => setSandi(e.target.value)}
                  required
                  minLength={8}
                  maxLength={72}
                  disabled={pendingTambah}
                  autoComplete="new-password"
                  placeholder="Minimal 8 karakter"
                  className={kelasInput}
                />
              </div>

              <div>
                <label
                  htmlFor="konfirmasi-sandi-staf"
                  className="mb-1.5 block text-xs font-semibold text-slate-700"
                >
                  Konfirmasi kata sandi
                </label>
                <input
                  id="konfirmasi-sandi-staf"
                  type="password"
                  value={konfirmasiSandi}
                  onChange={(e) => setKonfirmasiSandi(e.target.value)}
                  required
                  minLength={8}
                  maxLength={72}
                  disabled={pendingTambah}
                  autoComplete="new-password"
                  placeholder="Ulangi kata sandi"
                  className={kelasInput}
                />
              </div>

              <div>
                <label htmlFor="peran-staf" className="mb-1.5 block text-xs font-semibold text-slate-700">
                  Peran
                </label>
                <select
                  id="peran-staf"
                  value={peran}
                  onChange={(e) => setPeran(e.target.value === 'admin' ? 'admin' : 'staf')}
                  disabled={pendingTambah}
                  className={kelasInput}
                >
                  <option value="staf">Staf</option>
                  <option value="admin">Admin</option>
                </select>
                <p className="mt-1 text-[11px] text-slate-500">
                  Admin dapat menghapus data, mengelola akun, dan mengunduh backup.
                </p>
              </div>

              {galatForm && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-xs text-red-700"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{galatForm}</span>
                </div>
              )}

              <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-4">
                <button
                  type="button"
                  onClick={tutupFormTambah}
                  disabled={pendingTambah}
                  className="rounded-lg px-4 py-2.5 text-xs font-semibold text-slate-600 transition-colors hover:bg-slate-100 disabled:cursor-not-allowed"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={pendingTambah}
                  className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2.5 text-xs font-semibold text-white shadow-sm transition-all hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-70"
                >
                  {pendingTambah ? (
                    <RefreshCw className="h-4 w-4 animate-spin" />
                  ) : (
                    <UserPlus className="h-4 w-4" />
                  )}
                  {pendingTambah ? 'Menyimpan...' : 'Simpan akun'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Dialog ubah nama */}
      {namaTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="judul-ubah-nama"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4"
        >
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white shadow-xl">
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 p-5">
              <div>
                <h2 id="judul-ubah-nama" className="text-base font-bold text-slate-900">
                  Ubah Nama Akun
                </h2>
                <p className="mt-0.5 break-all text-xs text-slate-500">
                  {namaTarget.email || '-'}
                </p>
              </div>
              <button
                type="button"
                onClick={tutupUbahNama}
                disabled={pendingNama}
                aria-label="Tutup"
                className="rounded p-1 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 disabled:cursor-not-allowed"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={simpanNama} className="space-y-4 p-5">
              <div>
                <label
                  htmlFor="nama-baru"
                  className="mb-1.5 block text-xs font-semibold text-slate-700"
                >
                  Nama lengkap
                </label>
                <input
                  id="nama-baru"
                  type="text"
                  value={namaBaru}
                  onChange={(e) => setNamaBaru(e.target.value)}
                  required
                  minLength={2}
                  maxLength={100}
                  disabled={pendingNama}
                  autoComplete="off"
                  placeholder="Contoh: Siti Aminah"
                  className={kelasInput}
                />
                <p className="mt-1 text-[11px] text-slate-500">
                  Nama ini tampil di daftar akun.
                </p>
              </div>

              {galatNama && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-xs text-red-700"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{galatNama}</span>
                </div>
              )}

              <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-4">
                <button
                  type="button"
                  onClick={tutupUbahNama}
                  disabled={pendingNama}
                  className="rounded-lg px-4 py-2.5 text-xs font-semibold text-slate-600 transition-colors hover:bg-slate-100 disabled:cursor-not-allowed"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={pendingNama}
                  className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2.5 text-xs font-semibold text-white shadow-sm transition-all hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-70"
                >
                  {pendingNama ? (
                    <RefreshCw className="h-4 w-4 animate-spin" />
                  ) : (
                    <Pencil className="h-4 w-4" />
                  )}
                  {pendingNama ? 'Menyimpan...' : 'Simpan nama'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Dialog reset kata sandi */}
      {resetTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="judul-reset-sandi"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4"
        >
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white shadow-xl">
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 p-5">
              <div>
                <h2 id="judul-reset-sandi" className="text-base font-bold text-slate-900">
                  Atur Ulang Kata Sandi
                </h2>
                <p className="mt-0.5 break-all text-xs text-slate-500">
                  {resetTarget.full_name || 'Tanpa nama'} · {resetTarget.email || '-'}
                </p>
              </div>
              <button
                type="button"
                onClick={tutupReset}
                disabled={pendingReset}
                aria-label="Tutup"
                className="rounded p-1 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 disabled:cursor-not-allowed"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={simpanReset} className="space-y-4 p-5">
              <div>
                <label htmlFor="sandi-baru" className="mb-1.5 block text-xs font-semibold text-slate-700">
                  Kata sandi baru
                </label>
                <input
                  id="sandi-baru"
                  type="password"
                  value={sandiBaru}
                  onChange={(e) => setSandiBaru(e.target.value)}
                  required
                  minLength={8}
                  maxLength={72}
                  disabled={pendingReset}
                  autoComplete="new-password"
                  placeholder="Minimal 8 karakter"
                  className={kelasInput}
                />
              </div>

              <div>
                <label
                  htmlFor="konfirmasi-sandi-baru"
                  className="mb-1.5 block text-xs font-semibold text-slate-700"
                >
                  Konfirmasi kata sandi baru
                </label>
                <input
                  id="konfirmasi-sandi-baru"
                  type="password"
                  value={konfirmasiBaru}
                  onChange={(e) => setKonfirmasiBaru(e.target.value)}
                  required
                  minLength={8}
                  maxLength={72}
                  disabled={pendingReset}
                  autoComplete="new-password"
                  placeholder="Ulangi kata sandi baru"
                  className={kelasInput}
                />
              </div>

              {galatReset && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-xs text-red-700"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{galatReset}</span>
                </div>
              )}

              <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-4">
                <button
                  type="button"
                  onClick={tutupReset}
                  disabled={pendingReset}
                  className="rounded-lg px-4 py-2.5 text-xs font-semibold text-slate-600 transition-colors hover:bg-slate-100 disabled:cursor-not-allowed"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={pendingReset}
                  className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2.5 text-xs font-semibold text-white shadow-sm transition-all hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-70"
                >
                  {pendingReset ? (
                    <RefreshCw className="h-4 w-4 animate-spin" />
                  ) : (
                    <KeyRound className="h-4 w-4" />
                  )}
                  {pendingReset ? 'Menyimpan...' : 'Simpan kata sandi'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
