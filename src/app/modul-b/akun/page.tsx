import { redirect } from 'next/navigation'
import { createClient } from '@/utils/supabase/server'
import { PageHeader } from '@/components/layout/PageHeader'
import GantiKataSandi from '@/components/akun/GantiKataSandi'
import { User, Mail, BadgeCheck, CalendarDays } from 'lucide-react'

export const dynamic = 'force-dynamic'

export default async function AkunPageModulB() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    redirect('/login')
  }

  const { data: profil, error: galatProfil } = await supabase
    .from('profiles')
    .select('full_name, email, role, created_at')
    .eq('id', user.id)
    .maybeSingle()

  if (galatProfil) {
    console.error('Gagal memuat profil akun:', galatProfil.message)
  }

  const email = profil?.email || user.email || '-'
  const nama = (profil?.full_name || '').trim() || 'Tanpa nama'
  const peran = profil?.role === 'admin' ? 'Admin' : 'Staf'
  const inisial = (profil?.full_name || email).trim().substring(0, 2).toUpperCase() || '?'
  const dibuatPada = profil?.created_at || user.created_at
  const bergabung = dibuatPada
    ? new Date(dibuatPada).toLocaleDateString('id-ID', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      })
    : '-'

  const info = [
    { icon: Mail, label: 'Email', nilai: email },
    { icon: BadgeCheck, label: 'Peran', nilai: peran },
    { icon: CalendarDays, label: 'Akun dibuat', nilai: bergabung },
  ]

  return (
    <div className="min-h-screen bg-slate-50 p-8">
      <div className="mx-auto max-w-2xl space-y-6">
        <PageHeader
          accent="emerald"
          icon={User}
          title="Profil Akun"
          description="Informasi akun yang sedang login dan pengaturan kata sandi."
        />

        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="flex items-center gap-4 border-b border-slate-100 p-6">
            <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-800 via-emerald-700 to-slate-600 text-xl font-bold text-white shadow-md shadow-emerald-900/20">
              {inisial}
            </div>
            <div className="min-w-0">
              <p className="truncate text-lg font-bold text-slate-900">{nama}</p>
              <p className="truncate text-xs text-slate-500">{email}</p>
              <span className="mt-1 inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700">
                ● AKTIF
              </span>
            </div>
          </div>

          <dl className="divide-y divide-slate-100">
            {info.map(({ icon: Icon, label, nilai }) => (
              <div key={label} className="flex items-center gap-4 px-6 py-4">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
                  <Icon className="h-[18px] w-[18px]" />
                </span>
                <div className="min-w-0">
                  <dt className="text-xs font-medium text-slate-500">{label}</dt>
                  <dd className="mt-0.5 truncate text-sm font-semibold text-slate-800">
                    {nilai}
                  </dd>
                </div>
              </div>
            ))}
          </dl>

          <p className="border-t border-slate-100 bg-slate-50 px-6 py-4 text-xs text-slate-500">
            Ingin keluar dari akun? Gunakan tombol keluar di pojok kiri bawah menu.
          </p>
        </div>

        <GantiKataSandi />
      </div>
    </div>
  )
}
