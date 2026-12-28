import { createClient } from '@/utils/supabase/server'
import { PageHeader } from '@/components/modul-a/PageHeader'
import { SubmitButton } from '@/components/ui/SubmitButton'
import GantiKataSandi from '@/components/akun/GantiKataSandi'
import { User, Mail, BadgeCheck, CalendarDays, LogOut } from 'lucide-react'
import { logout } from './actions'

export default async function AkunPage() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  const email = user?.email ?? '-'
  const inisial = email.substring(0, 2).toUpperCase()
  const bergabung = user?.created_at
    ? new Date(user.created_at).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })
    : '-'

  const info = [
    { icon: Mail, label: 'Email', nilai: email },
    { icon: BadgeCheck, label: 'Peran', nilai: 'Staf Kelurahan' },
    { icon: CalendarDays, label: 'Akun dibuat', nilai: bergabung },
  ]

  return (
    <div className="min-h-screen bg-slate-50 p-8">
      <div className="mx-auto max-w-2xl space-y-6">
        <PageHeader icon={User} title="Profil Akun" description="Informasi akun staf yang sedang login dan pengaturan kata sandi." />

        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="flex items-center gap-4 border-b border-slate-100 p-6">
            <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-brand-800 to-slate-500 text-xl font-bold text-white shadow-md shadow-brand-900/20">
              {inisial}
            </div>
            <div className="min-w-0">
              <p className="truncate text-lg font-bold text-slate-900">{email}</p>
              <span className="mt-1 inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700">
                ● AKTIF
              </span>
            </div>
          </div>

          <dl className="divide-y divide-slate-100">
            {info.map(({ icon: Icon, label, nilai }) => (
              <div key={label} className="flex items-center gap-4 px-6 py-4">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
                  <Icon className="h-[18px] w-[18px]" />
                </span>
                <div className="min-w-0">
                  <dt className="text-xs font-medium text-slate-500">{label}</dt>
                  <dd className="mt-0.5 truncate text-sm font-semibold text-slate-800">{nilai}</dd>
                </div>
              </div>
            ))}
          </dl>

          <form action={logout} className="flex justify-end border-t border-slate-100 bg-slate-50 px-6 py-4">
            <SubmitButton
              loadingText="Keluar..."
              className="!w-auto gap-2 border border-red-200 !bg-white px-5 !text-red-600 hover:!bg-red-50"
            >
              <span className="inline-flex items-center gap-2">
                <LogOut className="h-4 w-4" /> Keluar dari akun
              </span>
            </SubmitButton>
          </form>
        </div>

        <GantiKataSandi />
      </div>
    </div>
  )
}